import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { Client } from 'pg';
import { assertSafeEnvironment, getEffectiveDbConfig } from './env-safety.mjs';

const cfg = getEffectiveDbConfig();
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
for (const url of [cfg.apiUrl,cfg.webUrl]) assert.ok(['127.0.0.1','localhost'].includes(new URL(url).hostname));
assert.ok(['127.0.0.1','localhost'].includes(cfg.host));
const secret = process.env.PAYMENT_WEBHOOK_SECRET;
assert.ok(secret && Buffer.byteLength(secret) >= 32, 'Expected a throwaway sandbox signing key');
const db = new Client({host:cfg.host,port:Number(cfg.port),user:cfg.user,password:cfg.password,database:cfg.effectiveDbName});
await db.connect();
let browser;
try {
  const rows = async (query,params) => (await db.query(query,params)).rows;
  assertSafeEnvironment(process.env,(await rows('SELECT current_database() AS name'))[0].name);
  const api = (path,token,body,key) => fetch(cfg.apiUrl + path, {
    method:body === undefined ? 'GET' : 'POST',
    headers:{'Content-Type':'application/json', ...(token && {Authorization:'Bearer '+token}), ...(key && {'Idempotency-Key':key})},
    body:JSON.stringify(body),
  });
  const customer = async () => {
    const credentials={email:'payment-'+randomUUID()+'@example.invalid',password:randomUUID()};
    assert.equal((await api('/auth/register',null,credentials)).status,201);
    const response=await api('/auth/login',null,credentials);
    assert.equal(response.status,200);
    return response.json();
  };
  const buyer=await customer(), other=await customer();
  const [ingredient]=await rows("INSERT INTO ingredients(name,unit,on_hand) VALUES($1,'ml',100) RETURNING id",[randomUUID()]);
  const [product]=await rows('INSERT INTO products(name,price) VALUES($1,30000) RETURNING id',['Webhook '+randomUUID()]);
  const [recipe]=await rows("INSERT INTO recipe_versions(product_id,size,version,author_id) VALUES($1,'SMALL',1,$2) RETURNING id",[product.id,buyer.user.id]);
  await rows('INSERT INTO recipe_items VALUES($1,$2,5)',[recipe.id,ingredient.id]);
  const order=async()=>{
    const response=await api('/orders',buyer.accessToken,{customerName:'Sandbox',customerPhone:'000000',checkoutSessionId:randomUUID(),items:[{productId:product.id,quantity:1}]},randomUUID());
    assert.equal(response.status,201);
    return response.json();
  };
  const begin=async(id,key)=>{
    const response=await api('/payments',buyer.accessToken,{orderId:id,amount:30000,method:'MOMO',mockOutcome:'PENDING'},key);
    assert.equal(response.status,201);
    const result=await response.json();
    assert.equal(result.status,'PENDING');
    return result.payment;
  };
  const event=(payment,status)=>({eventId:randomUUID(),transactionId:payment.transactionId,merchantReference:payment.merchantReference,amount:'30000.00',currency:'VND',status});
  const deliver=(payload,{timestamp=String(Math.floor(Date.now()/1000)),signed=JSON.stringify(payload)}={})=>{
    const signature=createHmac('sha256',secret).update(timestamp+'.').update(signed).digest('hex');
    return fetch(cfg.apiUrl+'/payments/webhooks/sandbox',{method:'POST',headers:{'Content-Type':'application/json',
      'X-BrewLite-Timestamp':timestamp,'X-BrewLite-Signature':signature},body:JSON.stringify(payload)});
  };
  const first=await order();
  const originalKey=randomUUID(), failed=await begin(first.id,originalKey);
  assert.equal((await deliver(event(failed,'FAILED'))).status,200);
  const retryKey=originalKey.slice(0,24)+randomUUID().slice(24);
  const retry=await begin(first.id,retryKey);
  assert.notEqual(retry.merchantReference,failed.merchantReference);
  const success=event(retry,'SUCCESS');
  assert.equal((await deliver(success,{signed:'different bytes'})).status,401);
  assert.equal((await deliver(success,{timestamp:String(Math.floor(Date.now()/1000)-600)})).status,401);
  assert.equal((await deliver({...success,amount:'30001.00'})).status,400);
  assert.equal((await deliver({...success,currency:'USD'})).status,400);
  assert.deepEqual(await rows('SELECT status FROM payments WHERE id=$1',[retry.id]),[{status:'PENDING'}]);
  const callbacks=await Promise.all(Array.from({length:8},()=>deliver(success)));
  assert.deepEqual([...new Set(callbacks.map(response=>response.status))],[200]);
  assert.equal((await deliver({...success,status:'FAILED'})).status,409);
  assert.equal((await deliver({...success,eventId:randomUUID(),status:'FAILED'})).status,409);
  const status = async key => (await (await api('/payments/status/'+key,buyer.accessToken)).json()).status;
  assert.equal(await status(retryKey),'SUCCESS');
  assert.deepEqual(await rows('SELECT count(*)::int AS count FROM payment_provider_events WHERE payment_id=$1',[retry.id]),[{count:1}]);
  const timeline='/payments/order/'+first.id+'/timeline';
  assert.equal((await api(timeline,other.accessToken)).status,404);
  const attempts=await (await api(timeline,buyer.accessToken)).json();
  assert.deepEqual(attempts.map(attempt=>attempt.events.map(h=>h.status)),[['PENDING','SUCCESS'],['PENDING','FAILED']]);
  assert.deepEqual(await rows('SELECT delta FROM ingredient_movements WHERE order_id=$1',[first.id]),[{delta:'-5.000'}]);

  const overdue=await order(), lateKey=randomUUID(), late=await begin(overdue.id,lateKey);
  await rows("UPDATE orders SET expires_at=clock_timestamp()-interval '1 minute' WHERE id=$1",[overdue.id]);
  const lateSuccess=event(late,'SUCCESS');
  const refunds=await Promise.all([deliver(lateSuccess),deliver(lateSuccess)]);
  assert.deepEqual(refunds.map(item=>item.status),[200,200]);
  assert.equal(await status(lateKey),'REFUNDED');
  assert.deepEqual(await rows('SELECT status FROM orders WHERE id=$1',[overdue.id]),[{status:'EXPIRED'}]);
  assert.deepEqual(await rows('SELECT amount FROM mock_gateway_refunds WHERE "merchantReference"=$1',[late.merchantReference]),[{amount:'30000.00'}]);
  assert.deepEqual(await rows('SELECT on_hand,reserved FROM ingredients WHERE id=$1',[ingredient.id]),[{on_hand:'95.000',reserved:'0.000'}]);
  const lateHistory=await (await api('/payments/order/'+overdue.id+'/timeline',buyer.accessToken)).json();
  assert.deepEqual(lateHistory[0].events.map(h=>h.status),['PENDING','REFUND_PENDING','REFUNDED']);

  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(auth=>{
    localStorage.setItem('brewlite_access_token',auth.accessToken);
    localStorage.setItem('brewlite_user',JSON.stringify(auth.user));
  },buyer);
  await page.goto(cfg.webUrl+'/menu#orders');
  const ticket=await (await api('/orders/'+first.id,buyer.accessToken)).json();
  const card=page.getByRole('article',{name:ticket.orderCode,exact:true});
  const details=card.getByRole('button',{name:/Chi tiết/});
  const [historyResponse]=await Promise.all([
    page.waitForResponse(response=>new URL(response.url()).pathname===timeline),
    details.click(),
  ]);
  assert.equal(historyResponse.status(),200);
  assert.deepEqual((await historyResponse.json()).map(item=>item.id),[retry.id,failed.id]);
  const region=page.getByRole('region',{name:'Lịch sử thanh toán đơn #'+first.id});
  await region.getByText('Giao dịch #'+retry.id+' ·', { exact:false }).waitFor();
  await region.getByText('Giao dịch #'+failed.id+' ·', { exact:false }).waitFor();
  console.log('Sandbox webhook verified: signed settlement, repeat delivery, retry after decline, clock and amount checks, one late refund, private payment history in Chromium.');
} finally {
  await browser?.close();
  await db.end();
}
