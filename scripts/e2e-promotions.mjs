import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { chromium } from 'playwright';
import { assertSafeEnvironment, getEffectiveDbConfig } from './env-safety.mjs';

const cfg = getEffectiveDbConfig();
for (const host of [cfg.host,new URL(cfg.apiUrl).hostname,new URL(cfg.webUrl).hostname])
  assert.ok(['localhost','127.0.0.1'].includes(host));
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
const db = new Client({host:cfg.host,port:Number(cfg.port),user:cfg.user,password:cfg.password,database:cfg.effectiveDbName});
await db.connect();
let browser;
try {
  const sql = async (query,args) => (await db.query(query,args)).rows;
  assertSafeEnvironment(process.env,(await sql('SELECT current_database() AS name'))[0].name);
  const api = (method,path,token,body,key) => fetch(cfg.apiUrl+path,{method,headers:{'Content-Type':'application/json',
    ...(token && {Authorization:'Bearer '+token}),...(key && {'Idempotency-Key':key})},body:JSON.stringify(body)});
  const register = async () => {
    const login = {email:'promo-'+randomUUID()+'@example.invalid',password:randomUUID()};
    assert.equal((await api('POST','/auth/register',null,login)).status,201);
    return (await api('POST','/auth/login',null,login)).json();
  };
  const admin = await register(), buyers = [await register(),await register()];
  await sql("UPDATE users SET role='ADMIN' WHERE id=$1",[admin.user.id]);
  const [ingredient] = await sql("INSERT INTO ingredients(name,unit,on_hand) VALUES($1,'g',60) RETURNING id",[randomUUID()]);
  const [product] = await sql('INSERT INTO products(name,price) VALUES($1,30000) RETURNING id',['Promo '+randomUUID()]);
  const [recipe] = await sql("INSERT INTO recipe_versions(product_id,size,version,author_id) VALUES($1,'SMALL',1,$2) RETURNING id",[product.id,admin.user.id]);
  await sql('INSERT INTO recipe_items VALUES($1,$2,5)',[recipe.id,ingredient.id]);
  const items = [{productId:product.id,size:'SMALL',toppings:[],quantity:2,note:''}];
  for (const buyer of buyers) {
    assert.equal((await api('PUT','/cart',buyer.accessToken,{revision:0,requestId:randomUUID(),items})).status,200);
  }
  browser = await chromium.launch();
  async function session(auth,path) {
    const page = await browser.newPage();
    await page.addInitScript(auth=>{
      localStorage.setItem('brewlite_access_token',auth.accessToken);
      localStorage.setItem('brewlite_user',JSON.stringify(auth.user));
    },auth);
    await page.goto(cfg.webUrl+path);
    return page;
  }
  const adminPage = await session({...admin,user:{...admin.user,role:'ADMIN'}},'/store');
  await adminPage.getByText('Quản lý mã ưu đãi',{exact:true}).click();
  const code = 'T'+randomUUID().slice(0,8).toUpperCase();
  const year = new Date().getUTCFullYear();
  for (const [label,value] of [['Mã ưu đãi',code],['Giảm (%)','20'],['Đơn tối thiểu (đ)','60000'],
    ['Tổng số lượt','1'],['Lượt mỗi khách','1'],['Bắt đầu',(year-1)+'-01-01T00:00'],['Kết thúc',(year+1)+'-01-01T00:00']]) {
    await adminPage.getByLabel(label,{exact:true}).fill(value);
  }
  await adminPage.getByRole('button',{name:'Tạo mã ưu đãi'}).click();
  await adminPage.getByText('Đã tạo mã ưu đãi.',{exact:true}).waitFor();
  const quote = (user,c=code,cartRevision=1) => api('POST','/promotions/quote',user.accessToken,{code:c,cartRevision});
  const order = (user,body,key) => api('POST','/orders',user.accessToken,body,key);
  const body = () => ({items,customerName:'Promo buyer',customerPhone:'0900000000',cartRevision:1,checkoutSessionId:randomUUID(),promotion:{code,netCents:4800000}});
  assert.equal((await api('GET','/promotions',buyers[0].accessToken)).status,403);
  assert.equal((await api('POST','/promotions/'+code+'/retire',buyers[0].accessToken,{})).status,403);
  assert.equal((await quote(buyers[0],code,0)).status,409);
  assert.equal((await quote(buyers[0],'UNKNOWN-'+code)).status,409);
  for (const buyer of buyers) assert.deepEqual(await (await quote(buyer)).json(),{
    code,cartRevision:1,subtotalCents:6000000,discountCents:1200000,netCents:4800000});
  async function campaign(suffix,overrides={}) {
    const alternate=code+suffix;
    const created=await api('POST','/promotions',admin.accessToken,{code:alternate,minimum:60000,
      startsAt:new Date(Date.now()-3600000).toISOString(),endsAt:new Date(Date.now()+3600000).toISOString(),
      percent:20,quota:5,perCustomer:1,...overrides});
    assert.equal(created.status,201); return alternate;
  }
  for (const [suffix,settings] of [['MIN',{minimum:60001}],['FUT',{startsAt:new Date(Date.now()+300000).toISOString()}],
    ['END',{endsAt:new Date(Date.now()-300000).toISOString()}]]) {
    const alternate=await campaign(suffix,settings);
    assert.equal((await quote(buyers[0],alternate)).status,409);
  }
  const changed = {...body(),promotion:{code,netCents:100}};
  assert.equal((await order(buyers[0],changed,randomUUID())).status,409);
  const orders = buyers.map(body), keys = buyers.map(()=>randomUUID());
  const race = await Promise.all(buyers.map((b,i)=>order(b,orders[i],keys[i])));
  assert.deepEqual(race.map(r=>r.status).sort(),[201,409]);
  const winner = race.findIndex(r=>r.status===201);
  const first = await race[winner].json();
  assert.equal((await (await order(buyers[winner],orders[winner],keys[winner])).json()).id,first.id);
  assert.equal((await order(buyers[winner],{...orders[winner],promotion:undefined},keys[winner])).status,409);
  assert.equal((await sql('SELECT reserved FROM ingredients WHERE id=$1',[ingredient.id]))[0].reserved,'10.000');
  assert.equal((await api('POST','/orders/'+first.id+'/cancel',buyers[winner].accessToken,{})).status,200);
  assert.equal((await sql('SELECT reserved FROM ingredients WHERE id=$1',[ingredient.id]))[0].reserved,'0.000');

  const customer = buyers[1-winner];
  const page = await session(customer,'/menu');
  await page.getByRole('button',{name:/Giỏ hàng: 2 món/i}).click();
  const drawer = page.getByRole('dialog',{name:/giỏ hàng của bạn/i});
  await drawer.getByRole('textbox',{name:'Mã ưu đãi',exact:true}).fill(code.toLowerCase());
  await drawer.getByRole('button',{name:'Áp dụng'}).click();
  await drawer.getByText('Đã áp dụng '+code+'.',{exact:false}).waitFor();
  await drawer.getByRole('button',{name:/Tiếp tục đặt hàng/i}).click();
  await drawer.getByLabel(/Tên khách hàng/i).fill('Promo buyer');
  await drawer.getByLabel(/Số điện thoại/i).fill('0900000000');
  const submitted = page.waitForResponse(r=>new URL(r.url()).pathname==='/orders' && r.request().method()==='POST');
  await drawer.getByRole('button',{name:/Xác nhận đặt hàng/i}).click();
  const response = await submitted;
  assert.equal(response.status(),201);
  const sale = await response.json();
  assert.equal(sale.promotionCode,code);
  assert.equal(sale.discountAmount,'12000.00');
  assert.equal(sale.totalAmount,'48000.00');
  const pay = amount=>api('POST','/payments',customer.accessToken,{orderId:sale.id,amount,method:'MOMO',mockOutcome:'SUCCESS'},randomUUID());
  assert.equal((await pay(48000)).status,201);
  assert.equal((await sql('SELECT amount FROM payments WHERE "orderId"=$1 AND status=\'SUCCESS\'',[sale.id]))[0].amount,'48000.00');
  assert.equal((await quote(buyers[winner])).status,409);
  await adminPage.getByRole('button',{name:'Dừng mã '+code}).click();
  await adminPage.getByText('Đã dừng mã '+code+'.',{exact:true}).waitFor();
  assert.deepEqual(await sql('SELECT created_by,retired_by FROM promotions WHERE code=$1',[code]),[{created_by:admin.user.id,retired_by:admin.user.id}]);
  const alternate=await campaign('LATE');
  const lateUser=buyers[winner];
  const lateOrder=await order(lateUser,{...body(),promotion:{code:alternate,netCents:4800000}},randomUUID());
  assert.equal(lateOrder.status,201);
  const pending=await lateOrder.json();
  assert.equal((await quote(lateUser,alternate)).status,409);
  const started=await api('POST','/payments',lateUser.accessToken,{orderId:pending.id,amount:48000,method:'MOMO',mockOutcome:'PENDING'},randomUUID());
  assert.equal(started.status,201);
  const {payment}=await started.json();
  await sql("UPDATE orders SET expires_at=clock_timestamp()-interval '1 minute' WHERE id=$1",[pending.id]);
  const eventBody=JSON.stringify({eventId:randomUUID(),transactionId:payment.transactionId,merchantReference:payment.merchantReference,
    amount:'48000.00',currency:'VND',status:'SUCCESS'});
  const timestamp=String(Math.floor(Date.now()/1000));
  const signature=createHmac('sha256',process.env.PAYMENT_WEBHOOK_SECRET).update(timestamp+'.'+eventBody).digest('hex');
  const deliver=()=>fetch(cfg.apiUrl+'/payments/webhooks/sandbox',{method:'POST',headers:{'Content-Type':'application/json',
    'X-BrewLite-Timestamp':timestamp,'X-BrewLite-Signature':signature},body:eventBody});
  assert.deepEqual((await Promise.all([deliver(),deliver()])).map(r=>r.status),[200,200]);
  assert.deepEqual(await sql('SELECT amount FROM mock_gateway_refunds WHERE "merchantReference"=$1',[payment.merchantReference]),[{amount:'48000.00'}]);
  assert.equal((await quote(lateUser,alternate)).status,200);
  console.log('Promotion PASS: browser administration and checkout, 60000 to 48000 VND, last-slot contention, cancellation, replay and one net payment.');
} finally { await browser?.close(); await db.end(); }
