import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Client} from 'pg';
import {chromium} from 'playwright';
import {assertSafeEnvironment,getEffectiveDbConfig} from './env-safety.mjs';

const cfg=getEffectiveDbConfig();
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
for(const host of [cfg.host,new URL(cfg.apiUrl).hostname,new URL(cfg.webUrl).hostname])assert.ok(['localhost','127.0.0.1'].includes(host));
const db=new Client({host:cfg.host,port:Number(cfg.port),user:cfg.user,password:cfg.password,database:cfg.effectiveDbName});
await db.connect();let browser;
try{
  const sql=async(query,args)=>(await db.query(query,args)).rows;
  assertSafeEnvironment(process.env,(await sql('SELECT current_database() AS name'))[0].name);
  const api=(method,path,auth,body,key)=>fetch(cfg.apiUrl+path,{method,headers:{'Content-Type':'application/json',
    ...(auth && {Authorization:'Bearer '+auth.accessToken}),...(key && {'Idempotency-Key':key})},body:JSON.stringify(body)});
  async function register(){
    const creds={email:'lots-'+randomUUID()+'@example.invalid',password:randomUUID()};
    assert.equal((await api('POST','/auth/register',null,creds)).status,201);
    return (await api('POST','/auth/login',null,creds)).json();
  }
  const admin=await register(), buyers=[await register(),await register(),await register()];
  await sql("UPDATE users SET role='ADMIN' WHERE id=$1",[admin.user.id]);
  const name='Nguyên liệu lô '+randomUUID().slice(0,8);
  const made=await api('POST','/inventory/ingredients',admin,{name,unit:'g',lowStock:'3',lotTracked:true});
  assert.equal(made.status,201);const ing=await made.json();
  const base='/inventory/ingredients/'+ing.id;
  const days=(await sql(`SELECT (d-1)::text AS past,(d+1)::text AS early,(d+4)::text AS late FROM
    (SELECT (clock_timestamp() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS d) v`))[0];
  const post=m=>api('POST',base+'/movements',admin,m);
  const receive=(lotCode,expiresOn,quantity)=>({lotCode,expiresOn,quantity,unit:'g',receiptCost:'1000',reason:'Kiểm thử lô',kind:'RECEIPT',requestId:randomUUID()});
  const bad=receive('OLD',days.past,'30'),late=receive('LATE',days.late,'7');
  assert.equal((await post({...bad,expiresOn:undefined})).status,400);
  for(const m of [bad,late]) assert.equal((await post(m)).status,201);
  assert.equal((await post({...late,expiresOn:days.early})).status,409);
  const [p]=await sql('INSERT INTO products(name,price) VALUES($1,30000) RETURNING id',['Lots '+randomUUID()]);
  const [r]=await sql("INSERT INTO recipe_versions(product_id,size,version,author_id) VALUES($1,'SMALL',1,$2) RETURNING id",[p.id,admin.user.id]);
  await sql('INSERT INTO recipe_items VALUES($1,$2,6)',[r.id,ing.id]);
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(auth=>{
    localStorage.setItem('brewlite_access_token',auth.accessToken);localStorage.setItem('brewlite_user',JSON.stringify({...auth.user,role:'ADMIN'}));
  },admin);
  await page.goto(cfg.webUrl+'/menu#account');
  const panel=page.getByRole('region',{name:'Kho nguyên liệu',exact:true});
  await panel.getByRole('button',{name,exact:true}).click();
  await panel.getByLabel('Mã lô nhập').fill('EARLY');
  await panel.getByLabel('Hạn dùng của lô').fill(days.early);
  await panel.getByLabel('Số lượng',{exact:true}).fill('5');
  await panel.getByLabel('Tổng giá nhập (đ)').fill('500');
  await panel.getByLabel('Lý do',{exact:true}).fill('Lô nhận sau có hạn gần nhất');
  await panel.getByRole('button',{name:'Ghi phiếu kho'}).click();
  const lotList=panel.getByRole('region',{name:'Tồn kho theo lô'});
  await lotList.getByText(/EARLY · Hạn/).waitFor();
  assert.match(await lotList.innerText(),/OLD .*Không dùng cho đơn mới/);
  assert.equal((await api('GET',base+'/lots',buyers[0])).status,403);
  const availability=async()=>(await (await api('POST','/products/availability',null,{selection:{productId:p.id,size:'SMALL',quantity:1,toppings:[]},cart:[]})).json()).capacity;
  assert.equal(await availability(),2);
  const place=b=>api('POST','/orders',b,{customerName:'Lot test',customerPhone:'0900000000',items:[{productId:p.id,quantity:1}],checkoutSessionId:randomUUID()},randomUUID());
  const first=await place(buyers[0]);assert.equal(first.status,201);const order=await first.json();
  const allocations=async id=>sql('SELECT l.code,a.quantity FROM order_lot_allocations a JOIN ingredient_lots l ON l.id=a.lot_id WHERE a.order_id=$1 ORDER BY l.expires_on,l.id',[id]);
  assert.deepEqual(await allocations(order.id),[{code:'EARLY',quantity:'5.000'},{code:'LATE',quantity:'1.000'}]);
  const race=await Promise.all(buyers.slice(1).map(place));
  assert.equal(race.filter(r=>r.status===201).length,1);
  const failed=race.find(r=>r.status!==201);assert.ok([400,409].includes(failed.status));
  const idx=race.findIndex(r=>r.status===201);
  const held=await race[idx].json();assert.deepEqual(await allocations(held.id),[{code:'LATE',quantity:'6.000'}]);
  assert.equal(await availability(),0);
  const change=(kind,lotCode,quantity)=>({kind,lotCode,quantity,reason:'Kiểm kê lô',unit:'g',requestId:randomUUID()});
  assert.equal((await post(change('COUNT','EARLY','4'))).status,409);
  assert.equal((await post(change('ISSUE','OLD','1'))).status,409);
  const paid=await api('POST','/payments',buyers[0],{orderId:order.id,amount:30000,method:'MOMO',mockOutcome:'SUCCESS'},randomUUID());assert.equal(paid.status,201);
  await sql("UPDATE orders SET expires_at=clock_timestamp()-interval '1 minute' WHERE id=$1",[held.id]);
  const due=await api('POST','/orders/'+held.id+'/cancel',buyers[idx+1],{});
  assert.ok([200,409].includes(due.status));assert.equal((await sql('SELECT status FROM orders WHERE id=$1',[held.id]))[0].status,'EXPIRED');
  assert.equal(await availability(),1);
  assert.deepEqual(await sql('SELECT code,on_hand,reserved FROM ingredient_lots WHERE ingredient_id=$1 ORDER BY expires_on',[ing.id]),
    [{code:'OLD',on_hand:'30.000',reserved:'0.000'},{code:'EARLY',on_hand:'0.000',reserved:'0.000'},{code:'LATE',on_hand:'6.000',reserved:'0.000'}]);
  const waste=change('WASTE','OLD','30');
  assert.equal((await post(waste)).status,201);assert.equal((await post(waste)).status,201);
  assert.equal((await post(change('COUNT','LATE','4'))).status,201);
  assert.equal(await availability(),0);
  assert.deepEqual(await sql('SELECT on_hand,reserved FROM ingredients WHERE id=$1',[ing.id]),[{on_hand:'4.000',reserved:'0.000'}]);
  const history=await (await api('GET',base+'/movements',admin)).json();
  assert.deepEqual(history.find(m=>m.order_id===order.id).allocations,[{code:'EARLY',quantity:'5.000'},{code:'LATE',quantity:'1.000'}]);
  console.log('Lots PASS: 42 g on hand but only 12 g eligible, FEFO across two lots, concurrent final portion, payment, expiry release, waste and per-lot count.');
}finally{await browser?.close();await db.end();}
