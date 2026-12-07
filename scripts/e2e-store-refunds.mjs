import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { Client } from 'pg';
import { assertSafeEnvironment, getEffectiveDbConfig } from './env-safety.mjs';

const cfg=getEffectiveDbConfig();
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
for (const host of [cfg.host,new URL(cfg.apiUrl).hostname,new URL(cfg.webUrl).hostname]) assert.ok(['localhost','127.0.0.1'].includes(host));
const db=new Client({host:cfg.host,port:Number(cfg.port),user:cfg.user,password:cfg.password,database:cfg.effectiveDbName});
await db.connect();let browser;
try{
  const rows=async(query,args)=>(await db.query(query,args)).rows;
  assertSafeEnvironment(process.env,(await rows('SELECT current_database() AS name'))[0].name);
  const api=(method,path,auth,body,key)=>fetch(cfg.apiUrl+path,{method,headers:{'Content-Type':'application/json',
    ...(auth && {Authorization:'Bearer '+auth.accessToken}),...(key && {'Idempotency-Key':key})},body:JSON.stringify(body)});
  async function create(){
    const login={email:'refund-'+randomUUID()+'@example.invalid',password:randomUUID()};
    assert.equal((await api('POST','/auth/register',null,login)).status,201);return (await api('POST','/auth/login',null,login)).json();
  }
  const admin=await create(),buyer=await create(),staff=await create(),admin2=await create();
  await rows("UPDATE users SET role='ADMIN' WHERE id=ANY($1::int[])",[[admin.user.id,admin2.user.id]]);
  await rows("UPDATE users SET role='STAFF' WHERE id=$1",[staff.user.id]);
  const [ingredient]=await rows("INSERT INTO ingredients(name,unit,on_hand,unit_cost) VALUES($1,'g',100,100) RETURNING id",[randomUUID()]);
  const [product]=await rows('INSERT INTO products(name,price) VALUES($1,30000) RETURNING id',['Refund '+randomUUID()]);
  const [recipe]=await rows("INSERT INTO recipe_versions(product_id,size,version,author_id) VALUES($1,'SMALL',1,$2) RETURNING id",[product.id,admin.user.id]);
  await rows('INSERT INTO recipe_items VALUES($1,$2,5)',[recipe.id,ingredient.id]);
  async function sale(){
    const placed=await api('POST','/orders',buyer,{items:[{productId:product.id,quantity:1}],customerName:'Sale',customerPhone:'0900000000',checkoutSessionId:randomUUID()},randomUUID());
    assert.equal(placed.status,201);const order=await placed.json();
    const res=await api('POST','/payments',buyer,{orderId:order.id,method:'MOMO',amount:30000,mockOutcome:'SUCCESS'},randomUUID());
    assert.equal(res.status,201);return {order,payment:(await res.json()).payment};
  }
  const first=await sale();
  const refund=(s,user,payload)=>api('POST','/store/transactions/'+s.payment.id+'/refund',user,payload);
  const approval={reason:'Khách yêu cầu hoàn trước pha',requestId:randomUUID()};
  assert.equal((await api('GET','/store/transactions',buyer)).status,403);
  for(const role of [buyer,staff]) assert.equal((await refund(first,role,approval)).status,403);
  const competing=await Promise.all([refund(first,admin,approval),refund(first,admin2,{...approval,requestId:randomUUID()})]);
  assert.deepEqual(competing.map(r=>r.status).sort(),[200,409]);
  const [money]=await rows('SELECT count(*)::int AS count,sum(amount)::text AS amount FROM mock_gateway_refunds WHERE "merchantReference"=$1',[first.payment.merchantReference]);
  assert.deepEqual(money,{count:1,amount:'30000.00'});
  const owner=await (await api('GET','/orders/'+first.order.id,buyer)).json();
  assert.equal(owner.status,'CANCELLED');assert.equal(owner.refundedAmount,'30000.00');
  assert.deepEqual(await rows('SELECT on_hand,reserved FROM ingredients WHERE id=$1',[ingredient.id]),[{on_hand:'95.000',reserved:'0.000'}]);

  const delivered=await sale();
  const action=(name,more={})=>api('POST','/store/orders/'+delivered.order.id+'/actions',staff,{action:name,requestId:randomUUID(),...more});
  assert.equal((await action('ACCEPT')).status,200);assert.equal((await action('START')).status,200);
  assert.equal((await refund(delivered,admin,{...approval,requestId:randomUUID()})).status,409);
  assert.equal((await action('READY')).status,200);
  const ticket=await (await api('GET','/orders/'+delivered.order.id,buyer)).json();
  assert.equal((await action('HANDOVER',{pickupCode:ticket.pickupCode})).status,200);
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(auth=>{
    localStorage.setItem('brewlite_access_token',auth.accessToken);
    localStorage.setItem('brewlite_user',JSON.stringify({...auth.user,role:'ADMIN'}));
  },admin);
  await page.goto(cfg.webUrl+'/store');
  await page.getByText('Giao dịch và hoàn tiền',{exact:true}).click();
  await page.getByLabel('Số đơn (tùy chọn)').fill(String(delivered.order.id));
  await page.getByRole('button',{name:'Tra giao dịch'}).click();
  await page.getByRole('button',{name:'Hoàn toàn bộ giao dịch #'+delivered.payment.id}).click();
  await page.getByLabel('Lý do hoàn tiền').fill('Bồi hoàn chất lượng sau bàn giao');
  await page.getByRole('button',{name:/Xác nhận hoàn 30.000 đ/}).click();
  await page.getByText(/Yêu cầu hoàn tiền · Đã hoàn/).waitFor();
  const completed=await (await api('GET','/orders/'+delivered.order.id,buyer)).json();
  assert.equal(completed.status,'COMPLETED');assert.equal(completed.refundedAmount,'30000.00');
  const history=await (await api('GET','/payments/order/'+delivered.order.id+'/timeline',buyer)).json();
  assert.equal(history[0].refundStatus,'CONFIRMED');
  assert.deepEqual(history[0].events.map(e=>e.status),['PENDING','SUCCESS','REFUNDED']);

  // Simulate a stop after the authorization is durable, followed by an uncertain provider result.
  const uncertain=await sale(), requestId=randomUUID(), reason='Đối soát sau gián đoạn';
  const [pending]=await rows(`INSERT INTO store_refunds(payment_id,actor_id,request_id,reason,amount) VALUES($1,$2,$3,$4,30000)
    RETURNING id,provider_key`,[uncertain.payment.id,admin.user.id,requestId,reason]);
  const key='store-refund-'+pending.provider_key;
  await rows(`INSERT INTO mock_gateway_refunds("merchantReference","refundKey","refundTransactionId",status,amount) VALUES($1,$2,$3,'PENDING',30000)`,
    [uncertain.payment.merchantReference,key,randomUUID()]);
  const resume=()=>refund(uncertain,admin,{requestId,reason});
  assert.equal((await (await resume()).json()).status,'QUEUED');
  assert.equal((await api('POST','/store/orders/'+uncertain.order.id+'/actions',staff,{action:'ACCEPT',requestId:randomUUID()})).status,409);
  assert.equal((await (await api('GET','/payments/order/'+uncertain.order.id+'/timeline',buyer)).json())[0].refundStatus,'QUEUED');
  await rows("UPDATE mock_gateway_refunds SET status='FAILED' WHERE \"refundKey\"=$1",[key]);
  assert.equal((await (await resume()).json()).status,'DECLINED');
  const fresh=await refund(uncertain,admin,{requestId:randomUUID(),reason:'Thử lại sau khi cổng đã từ chối'});
  assert.equal((await fresh.json()).status,'CONFIRMED');
  assert.deepEqual(await rows('SELECT status FROM store_refunds WHERE payment_id=$1 ORDER BY id',[uncertain.payment.id]),[{status:'DECLINED'},{status:'CONFIRMED'}]);
  console.log('Store refunds PASS: role enforcement, one provider refund, concurrent approvals, confirmed handover retained, uncertain and declined outcomes, retry and customer timeline.');
}finally{await browser?.close();await db.end();}
