import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { Client } from 'pg';
import { assertSafeEnvironment, getEffectiveDbConfig } from './env-safety.mjs';

const cfg=getEffectiveDbConfig();
for (const host of [cfg.host,new URL(cfg.apiUrl).hostname,new URL(cfg.webUrl).hostname])
  assert.ok(['localhost','127.0.0.1'].includes(host));
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
const db=new Client({host:cfg.host,port:Number(cfg.port),user:cfg.user,password:cfg.password,database:cfg.effectiveDbName});
await db.connect();
let browser;
try {
  const rows=async(query,args)=>(await db.query(query,args)).rows;
  assertSafeEnvironment(process.env,(await rows('SELECT current_database() AS name'))[0].name);
  const api=(path,auth,body,key)=>fetch(cfg.apiUrl+path,{method:body===undefined?'GET':'POST',
    headers:{'Content-Type':'application/json',...(auth && {Authorization:'Bearer '+auth.accessToken}),...(key && {'Idempotency-Key':key})},body:JSON.stringify(body)});
  const account=async()=>{
    const login={email:'report-'+randomUUID()+'@example.invalid',password:randomUUID()};
    assert.equal((await api('/auth/register',null,login)).status,201);
    return (await api('/auth/login',null,login)).json();
  };
  const admin=await account(),buyer=await account(),staff=await account();
  await rows("UPDATE users SET role='ADMIN' WHERE id=$1",[admin.user.id]);
  await rows("UPDATE users SET role='STAFF' WHERE id=$1",[staff.user.id]);
  const [ingredient]=await rows("INSERT INTO ingredients(name,unit,on_hand,unit_cost) VALUES($1,'g',100,125) RETURNING id",[randomUUID()]);
  const [product]=await rows('INSERT INTO products(name,price) VALUES($1,35000) RETURNING id,name',['Report '+randomUUID()]);
  const [recipe]=await rows("INSERT INTO recipe_versions(product_id,size,version,author_id) VALUES($1,'SMALL',1,$2) RETURNING id",[product.id,admin.user.id]);
  await rows('INSERT INTO recipe_items VALUES($1,$2,4)',[recipe.id,ingredient.id]);
  const order=async quantity=>{
    const res=await api('/orders',buyer,{customerName:'Report',customerPhone:'0900000000',checkoutSessionId:randomUUID(),items:[{productId:product.id,quantity}]},randomUUID());
    assert.equal(res.status,201);return res.json();
  };
  const pay=async (order,mockOutcome)=>{
    const res=await api('/payments',buyer,{orderId:order.id,amount:Number(order.totalAmount),method:'MOMO',mockOutcome},randomUUID());
    assert.equal(res.status,201);return (await res.json()).payment;
  };
  const sale=await order(2);
  await rows('UPDATE ingredients SET unit_cost=999 WHERE id=$1',[ingredient.id]);
  const paid=await pay(sale,'SUCCESS');
  const late=await order(1),attempt=await pay(late,'PENDING');
  await rows("UPDATE orders SET expires_at=clock_timestamp()-interval '1 minute' WHERE id=$1",[late.id]);
  const payload=JSON.stringify({eventId:randomUUID(),transactionId:attempt.transactionId,merchantReference:attempt.merchantReference,
    amount:'35000.00',currency:'VND',status:'SUCCESS'});
  const ts=String(Math.floor(Date.now()/1000));
  const signature=createHmac('sha256',process.env.PAYMENT_WEBHOOK_SECRET).update(ts+'.'+payload).digest('hex');
  assert.equal((await fetch(cfg.apiUrl+'/payments/webhooks/sandbox',{method:'POST',headers:{'Content-Type':'application/json',
    'X-BrewLite-Timestamp':ts,'X-BrewLite-Signature':signature},body:payload})).status,200);
  // Move only this fixture's event times to an unused reporting window spanning midnight in Vietnam.
  const [{day}]=await rows(`SELECT d::date::text AS day FROM generate_series('2090-01-01'::date,'2190-01-01'::date,'3 days') d
    WHERE NOT EXISTS (SELECT FROM payment_status_history h WHERE h.occurred_at>=d AND h.occurred_at<d+interval '3 days') LIMIT 1`);
  const day2=new Date(Date.parse(day)+86400000).toISOString().slice(0,10);
  await rows(`UPDATE payment_status_history SET occurred_at=($1::date + time '16:59') AT TIME ZONE 'UTC'
    WHERE payment_id=ANY($2::int[]) AND status IN ('SUCCESS','REFUND_PENDING')`,[day,[paid.id,attempt.id]]);
  await rows(`UPDATE payment_status_history SET occurred_at=($1::date + time '17:00') AT TIME ZONE 'UTC'
    WHERE payment_id=$2 AND status='REFUNDED'`,[day,attempt.id]);
  const path='/store/reports?from='+day+'&to='+day2;
  assert.equal((await api(path,null)).status,401);
  for (const auth of [buyer,staff]) assert.equal((await api(path,auth)).status,403);
  for (const range of ['from=2026-02-30&to=2026-03-01','from=2025-01-01&to=2026-12-31','from='+day2+'&to='+day])
    assert.equal((await api('/store/reports?'+range,admin)).status,400);
  const response=await api(path,admin);
  assert.equal(response.status,200);
  const result=await response.json();
  assert.deepEqual(result.daily.map(d=>[d.day,...['received','refunded','revenue','cost','profit','orders'].map(k=>Number(d[k]))]),
    [[day,105000,0,70000,1000,69000,1],[day2,0,35000,0,0,0,0]]);
  assert.deepEqual(['received','refunded','revenue','cost','profit','orders'].map(k=>Number(result.totals[k])),[105000,35000,70000,1000,69000,1]);
  assert.deepEqual(result.bestSellers,[{productId:product.id,name:product.name,quantity:'2'}]);
  assert.equal(result.stock.find(i=>i.id===ingredient.id).available,'92.000');
  const day3=new Date(Date.parse(day)+2*86400000).toISOString().slice(0,10);
  const queryDay=async d=>(await api('/store/reports?from='+d+'&to='+d,admin)).json();
  const empty=await queryDay(day3);
  assert.equal(Number(empty.totals.profit),0);
  assert.deepEqual(empty.daily,[]);
  // A pre-recipe legacy sale has revenue but no auditable line cost.
  const [legacy]=await rows(`INSERT INTO orders("userId","customerName","customerPhone","totalAmount",status)
    VALUES($1,'Historical fixture','000',12345,'PAID') RETURNING id`,[buyer.user.id]);
  await rows(`INSERT INTO order_items("productName","productId","orderId",quantity,"unitPrice",subtotal)
    VALUES('Legacy',NULL,$1,1,12345,12345)`,[legacy.id]);
  const [oldPayment]=await rows(`INSERT INTO payments("orderId","userId",amount,method,status,"idempotencyKey")
    VALUES($1,$2,12345,'MOMO','SUCCESS',$3) RETURNING id`,[legacy.id,buyer.user.id,randomUUID()]);
  await rows(`UPDATE payment_status_history SET occurred_at=($1::date + time '05:00') AT TIME ZONE 'UTC' WHERE payment_id=$2`,[day3,oldPayment.id]);
  const partial=await queryDay(day3);
  assert.equal(Number(partial.totals.revenue),12345);
  assert.equal(partial.totals.cost,null);
  assert.equal(partial.totals.profit,null);
  assert.equal(partial.totals.missingCostLines,1);
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(auth=>{
    localStorage.setItem('brewlite_access_token',auth.accessToken);
    localStorage.setItem('brewlite_user',JSON.stringify({...auth.user,role:'ADMIN'}));
  },admin);
  await page.goto(cfg.webUrl+'/store');
  await page.getByText('Báo cáo cửa hàng',{exact:true}).click();
  await page.getByLabel('Từ ngày').fill(day);
  await page.getByLabel('Đến ngày').fill(day2);
  await page.getByRole('button',{name:'Xem báo cáo'}).click();
  const panel=page.getByRole('region',{name:'Kết quả báo cáo'});
  await panel.getByText(product.name+' · 2 phần',{exact:true}).waitFor();
  assert.match(await panel.innerText(),/69\.000 đ/);
  console.log('Store report PASS: 105000 received, 35000 refunded across midnight, 70000 revenue, 1000 recipe cost, 69000 gross profit, 92 g available.');
} finally {await browser?.close();await db.end();}
