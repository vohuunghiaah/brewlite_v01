import assert from 'node:assert/strict';
import {availableParallelism, totalmem} from 'node:os';
import {randomUUID} from 'node:crypto';
import {Client} from 'pg';
import {chromium} from 'playwright';
import {getEffectiveDbConfig,assertSafeEnvironment} from './env-safety.mjs';

const cfg=getEffectiveDbConfig();
for (const url of [cfg.webUrl,cfg.apiUrl]) assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname));
assert.ok(['localhost','127.0.0.1'].includes(cfg.host));
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
const db=new Client({host:cfg.host,port:Number(cfg.port),user:cfg.user,password:cfg.password,database:cfg.effectiveDbName});
await db.connect();
let browser;
try {
  assertSafeEnvironment(process.env,(await db.query('SELECT current_database() AS name')).rows[0].name);
  const post=async(path,body,token,key)=>{
    const res=await fetch(cfg.apiUrl+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(key?{'Idempotency-Key':key}:{})},body:JSON.stringify(body)});
    return {status:res.status,data:await res.json()};
  };
  const createBuyer=async()=>{
    const login={email:'checkout-'+randomUUID()+'@example.invalid',password:randomUUID()};
    assert.equal((await post('/auth/register',login)).status,201);
    const buyer=await post('/auth/login',login);
    assert.equal(buyer.status,200);
    return buyer.data;
  };
  const buyer=await createBuyer(),other=await createBuyer();
  const p=(await db.query('INSERT INTO products(name,price) VALUES($1,30000) RETURNING id,name',['Checkout '+randomUUID().slice(0,8)])).rows[0];
  const ing=(await db.query("INSERT INTO ingredients(name,unit,on_hand) VALUES($1,'g',100) RETURNING id",[randomUUID()])).rows[0];
  const recipe=(await db.query("INSERT INTO recipe_versions(product_id,size,version,author_id) VALUES($1,'SMALL',1,$2) RETURNING id",[p.id,buyer.user.id])).rows[0];
  await db.query('INSERT INTO recipe_items VALUES($1,$2,1)',[recipe.id,ing.id]);
  const body={customerName:'Checkout',customerPhone:'00000000',items:[{productId:p.id,quantity:1}]};
  const key=randomUUID();
  const submit=(token,id,payload=body)=>post('/orders',payload,token,id);
  assert.equal((await submit(buyer.accessToken,null)).status,400);
  const elapsed=Date.now();
  const timings=[];
  let sampling=true, peakLockWaiters=0, samples=0;
  const monitor=(async()=>{
    while (sampling) {
      const [sample]=(await db.query(`SELECT count(*)::int AS waiting FROM pg_stat_activity
        WHERE datname=current_database() AND wait_event_type='Lock'`)).rows;
      peakLockWaiters=Math.max(peakLockWaiters,sample.waiting);
      samples++;
      await new Promise(resolve=>setTimeout(resolve,10));
    }
  })();
  const started=performance.now();
  const replies=await Promise.all(Array.from({length:100},async()=>{
    const t=performance.now();
    const result=await submit(buyer.accessToken,key);
    timings.push(performance.now()-t);
    return result;
  })).finally(()=>{sampling=false;});
  const duration=performance.now()-started;
  await monitor;
  timings.sort((a,b)=>a-b);
  const [summary]=(await db.query(`SELECT count(*)::int AS orders,
    count(*) FILTER (WHERE status IN ('PENDING','PAYMENT_FAILED') AND ingredient_checkout
      AND expires_at<=clock_timestamp())::int AS overdue FROM orders`)).rows;
  console.log('Checkout benchmark',JSON.stringify({
    node:process.version,platform:process.platform,logicalCpus:availableParallelism(),memoryGiB:Math.round(totalmem()/2**30),
    concurrent:timings.length,elapsedMs:Math.round(duration),requestsPerSecond:Math.round(timings.length*1000/duration),
    p50Ms:Math.round(timings[49]),p95Ms:Math.round(timings[94]),p99Ms:Math.round(timings[98]),
    samples,peakLockWaiters,...summary,
  }));
  assert.deepEqual([...new Set(replies.map(r=>r.status))],[201]);
  assert.equal(new Set(replies.map(r=>r.data.id)).size,1);
  const original=replies[0].data;
  assert.deepEqual((await submit(buyer.accessToken,key)).data,original);
  assert.equal((await submit(buyer.accessToken,key,{...body,customerPhone:'12345'})).status,409);
  const aliased=await submit(buyer.accessToken,randomUUID());
  assert.equal(aliased.data.id,original.id);
  assert.equal((await db.query('SELECT reserved FROM ingredients WHERE id=$1',[ing.id])).rows[0].reserved,'1.000');
  assert.equal((await db.query('SELECT count(*)::int AS n FROM checkout_sessions WHERE user_id=$1',[buyer.user.id])).rows[0].n,1);
  const read=async(token,key)=>fetch(cfg.apiUrl+'/orders/checkouts/'+key,{headers:{Authorization:'Bearer '+token}});
  assert.equal((await read(other.accessToken,key)).status,404);
  const separate=await submit(other.accessToken,key);
  assert.equal(separate.status,201);
  assert.notEqual(separate.data.id,original.id);
  assert.equal((await submit(buyer.accessToken,randomUUID(),{...body,checkoutSessionId:randomUUID()})).status,201);
  assert.equal((await submit(buyer.accessToken,randomUUID(),{...body,checkoutSessionId:randomUUID()})).status,201);
  assert.equal((await submit(buyer.accessToken,randomUUID(),{...body,checkoutSessionId:randomUUID()})).status,409);
  // Count accepted new keys in a rolling minute. Replays of an acknowledged key are always safe.
  for (let i=0;i<16;i++) assert.equal((await submit(buyer.accessToken,randomUUID())).status,201);
  assert.equal((await submit(buyer.accessToken,randomUUID())).status,429);
  assert.equal((await submit(buyer.accessToken,key)).data.id,original.id);
  console.log('100 concurrent HTTP checkouts returned the same order; one hold. Replay, conflicting body, ownership, new purchases and limits passed. Elapsed ms:',Date.now()-elapsed);

  // A failed checkout leaves no binding. The same key can succeed once the store receives stock.
  const unavailable={...body,items:[{productId:p.id,quantity:150}]};
  const retry=randomUUID();
  assert.equal((await submit(other.accessToken,retry,unavailable)).status,400);
  assert.equal((await read(other.accessToken,retry)).status,404);
  await db.query('UPDATE ingredients SET on_hand=300 WHERE id=$1',[ing.id]);
  assert.equal((await submit(other.accessToken,retry,unavailable)).status,201);
  await db.query("UPDATE orders SET status='PAID' WHERE id=$1",[separate.data.id]);
  assert.deepEqual((await submit(other.accessToken,key)).data,separate.data);
  assert.equal((await (await read(other.accessToken,key)).json()).status,'PAID');
  const repeatPurchase=await submit(other.accessToken,randomUUID());
  assert.equal(repeatPurchase.status,201);
  assert.notEqual(repeatPurchase.data.id,separate.data.id);

  browser=await chromium.launch();
  const context=await browser.newContext({viewport:{width:1440,height:900}});
  const customer=await createBuyer();
  await context.addInitScript(auth=>{
    localStorage.setItem('brewlite_access_token',auth.accessToken);
    localStorage.setItem('brewlite_user',JSON.stringify(auth.user));
  },customer);
  const page=await context.newPage();
  await page.goto(cfg.webUrl+'/menu');
  await page.getByRole('button',{name:'Thêm nhanh '+p.name+' vào giỏ'}).click();
  await page.getByRole('button',{name:/Giỏ hàng: 1 món/i}).click();
  const drawer=page.getByRole('dialog',{name:/giỏ hàng của bạn/i});
  await drawer.getByRole('button',{name:/Tiếp tục đặt hàng/i}).click();
  await drawer.getByLabel(/Tên khách hàng/i).fill('Response lost');
  await drawer.getByLabel(/Số điện thoại/i).fill('0900000000');
  let recoveredId, submitted=0;
  const dropped=Promise.withResolvers();
  await page.route('**/orders',async route=>{
    if (route.request().method()!=='POST') return route.continue();
    try {
      submitted++;
      const result=await route.fetch();
      assert.equal(result.status(),201);
      recoveredId=(await result.json()).id;
      await route.abort('failed');
      dropped.resolve();
    } catch (error) { dropped.reject(error); }
  });
  let timeout;
  try {
    const deadline=new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Checkout request did not complete')),30000);});
    await Promise.all([Promise.race([dropped.promise,deadline]),drawer.getByRole('button',{name:/Xác nhận đặt hàng/i}).evaluate(button=>{button.click();button.click();})]);
  } finally { clearTimeout(timeout); }
  assert.equal(submitted,1,'Repeated activation must submit one checkout request');
  await page.reload();
  await page.getByRole('button',{name:/Giỏ hàng: 1 món/i}).click();
  await drawer.getByRole('button',{name:'Tiếp tục thanh toán đơn #'+recoveredId}).waitFor();
  assert.equal((await db.query('SELECT count(*)::int AS n FROM orders WHERE "userId"=$1',[customer.user.id])).rows[0].n,1);
  console.log('Chromium resumed the same order after a dropped 201 response and page reload.');
} finally {
  await browser?.close();
  await db.end();
}
