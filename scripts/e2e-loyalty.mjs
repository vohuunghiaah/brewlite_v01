import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { Client } from 'pg';
import { assertSafeEnvironment, getEffectiveDbConfig } from './env-safety.mjs';

const cfg=getEffectiveDbConfig();
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
for (const host of [cfg.host,new URL(cfg.apiUrl).hostname,new URL(cfg.webUrl).hostname]) assert.ok(['localhost','127.0.0.1'].includes(host));
const db=new Client({host:cfg.host,port:Number(cfg.port),user:cfg.user,password:cfg.password,database:cfg.effectiveDbName});
const api=(method,path,auth,body,key)=>fetch(cfg.apiUrl+path,{method,
  headers:{'Content-Type':'application/json',...(auth && {Authorization:'Bearer '+auth.accessToken}),...(key && {'Idempotency-Key':key})},body:JSON.stringify(body)});
await db.connect();
let browser,admin,original;
try {
  const rows=async(query,args)=>(await db.query(query,args)).rows;
  assertSafeEnvironment(process.env,(await rows('SELECT current_database() AS name'))[0].name);
  const create=async()=>{
    const login={email:'loyal-'+randomUUID()+'@example.invalid',password:randomUUID()};
    assert.equal((await api('POST','/auth/register',null,login)).status,201);
    return (await api('POST','/auth/login',null,login)).json();
  };
  admin=await create(); const buyer=await create(),other=await create();
  await rows("UPDATE users SET role='ADMIN' WHERE id=$1",[admin.user.id]);
  const wallet=async auth=>(await api('GET','/loyalty',auth)).json();
  original=await wallet(admin);
  const adjustment={email:buyer.user.email,reason:'Kiểm kê thử nghiệm',points:10,requestId:randomUUID()};
  const adjust=body=>api('POST','/loyalty/adjust',admin,body);
  assert.equal((await api('POST','/loyalty/adjust',other,adjustment)).status,403);
  assert.equal((await api('POST','/loyalty/rate',buyer,{rate:1,revision:original.revision})).status,403);
  const repeated=await Promise.all([adjust(adjustment),adjust(adjustment)]);
  assert.deepEqual(repeated.map(r=>r.status),[200,200]);
  assert.equal((await repeated[0].json()).id,(await repeated[1].json()).id);
  assert.equal((await adjust({...adjustment,points:9})).status,409);
  assert.equal((await adjust({...adjustment,requestId:randomUUID(),points:-11})).status,409);
  assert.equal((await wallet(other)).balance,'0');

  browser=await chromium.launch();
  async function session(auth,path) {
    const page=await browser.newPage();
    await page.addInitScript(session=>{
      localStorage.setItem('brewlite_access_token',session.accessToken);
      localStorage.setItem('brewlite_user',JSON.stringify(session.user));
    },auth);
    await page.goto(cfg.webUrl+path);
    return page;
  }
  const adminPage=await session({...admin,user:{...admin.user,role:'ADMIN'}},'/store');
  await adminPage.getByText('Quản lý BrewPoints',{exact:true}).click();
  await adminPage.getByLabel('Đồng cho mỗi điểm (0 để tắt)').fill('1000');
  await adminPage.getByRole('button',{name:'Lưu tỷ lệ'}).click();
  await adminPage.getByText('Đã lưu tỷ lệ đổi điểm.',{exact:true}).waitFor();
  const [ing]=await rows("INSERT INTO ingredients(name,unit,on_hand) VALUES($1,'g',30) RETURNING id",[randomUUID()]);
  const [product]=await rows('INSERT INTO products(name,price) VALUES($1,35000) RETURNING id',['Points '+randomUUID()]);
  const [recipe]=await rows("INSERT INTO recipe_versions(product_id,size,version,author_id) VALUES($1,'SMALL',1,$2) RETURNING id",[product.id,admin.user.id]);
  await rows('INSERT INTO recipe_items VALUES($1,$2,5)',[recipe.id,ing.id]);
  const items=[{productId:product.id,size:'SMALL',toppings:[],quantity:1,note:''}];
  assert.equal((await api('PUT','/cart',buyer,{items,revision:0,requestId:randomUUID()})).status,200);
  const quote=()=>api('POST','/loyalty/quote',buyer,{points:10,cartRevision:1});
  assert.deepEqual(await (await quote()).json(),{points:10,rate:1000,subtotalCents:3500000,discountCents:1000000,netCents:2500000,cartRevision:1});
  const checkout=()=>({customerName:'Loyal',customerPhone:'0900000000',cartRevision:1,items,reward:{points:10,netCents:2500000},checkoutSessionId:randomUUID()});
  const orders=[checkout(),checkout()],keys=[randomUUID(),randomUUID()];
  const place=(body,key)=>api('POST','/orders',buyer,body,key);
  assert.equal((await place({...checkout(),promotion:{code:'OTHER',netCents:2500000}},randomUUID())).status,400);
  const race=await Promise.all(orders.map((o,i)=>place(o,keys[i])));
  assert.deepEqual(race.map(r=>r.status).sort(),[201,409]);
  const i=race.findIndex(r=>r.status===201);
  const held=await race[i].json();
  assert.equal((await (await place(orders[i],keys[i])).json()).id,held.id);
  assert.equal((await wallet(buyer)).balance,'0');
  assert.equal((await api('POST','/orders/'+held.id+'/cancel',buyer,{})).status,200);
  assert.equal((await wallet(buyer)).balance,'10');

  const page=await session(buyer,'/menu');
  await page.getByRole('button',{name:/Giỏ hàng: 1 món/i}).click();
  const drawer=page.getByRole('dialog',{name:/giỏ hàng của bạn/i});
  await drawer.getByLabel('Ưu đãi thanh toán').selectOption('points');
  await drawer.getByLabel('Số điểm muốn đổi').fill('10');
  await drawer.getByRole('button',{name:'Áp dụng'}).click();
  await drawer.getByText('Đã áp dụng 10 điểm.',{exact:false}).waitFor();
  await drawer.getByRole('button',{name:/Tiếp tục đặt hàng/i}).click();
  await drawer.getByLabel(/Tên khách hàng/i).fill('Loyal');
  await drawer.getByLabel(/Số điện thoại/i).fill('0900000000');
  const placed=page.waitForResponse(r=>new URL(r.url()).pathname==='/orders' && r.request().method()==='POST');
  await drawer.getByRole('button',{name:/Xác nhận đặt hàng/i}).click();
  const response=await placed;assert.equal(response.status(),201);
  const sale=await response.json();
  assert.equal(sale.totalAmount,'25000.00');
  const paid=await api('POST','/payments',buyer,{orderId:sale.id,amount:25000,method:'MOMO',mockOutcome:'SUCCESS'},randomUUID());
  assert.equal(paid.status,201);
  const payment=(await paid.json()).payment;
  assert.equal((await wallet(buyer)).balance,'2');
  await page.goto(cfg.webUrl+'/menu#account');await page.reload();
  const ledger=page.getByRole('region',{name:'Sổ điểm BrewPoints'});
  await ledger.getByText('2 điểm khả dụng').waitFor();
  await ledger.getByText('Lịch sử điểm',{exact:true}).click();
  await ledger.getByText('Tích từ đơn #'+sale.id+' · +2 điểm',{exact:false}).waitFor();
  const approval={requestId:randomUUID(),reason:'Hoàn đơn kiểm thử BrewPoints'};
  const authorize=()=>api('POST','/store/transactions/'+payment.id+'/refund',admin,approval);
  const confirmed=await authorize();assert.equal(confirmed.status,200);
  assert.equal((await confirmed.json()).status,'CONFIRMED');
  assert.equal((await (await authorize()).json()).status,'CONFIRMED');
  const refunded=await wallet(buyer);
  assert.equal(refunded.balance,'10');
  assert.deepEqual(refunded.entries.filter(e=>e.orderId===sale.id).map(e=>e.kind).sort(),['EARN','REDEEM','RETURN','REVERSE']);
  assert.equal(Number(refunded.balance),refunded.entries.reduce((sum,e)=>sum+e.points,0));
  console.log('Loyalty PASS: one adjustment, one reservation across concurrent checkouts, release on cancellation, 25000 VND paid, two points earned, reversal and refund credited once.');
} finally {
  try {
    if(original && admin) {
      const current=await (await api('GET','/loyalty',admin)).json();
      await api('POST','/loyalty/rate',admin,{rate:original.rate,revision:current.revision});
    }
  } finally {await browser?.close();await db.end();}
}
