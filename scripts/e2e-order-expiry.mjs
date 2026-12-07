import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { Client } from 'pg';
import { assertSafeEnvironment, getEffectiveDbConfig } from './env-safety.mjs';

// The caller owns the isolated API process. PostgreSQL remains online across its restart.
export async function verifyExpiryRestart(env, stopApi, startApi) {
  const cfg = getEffectiveDbConfig(env);
  assert.match(cfg.effectiveDbName, /^brewlite_v01_.*_test$/);
  for (const url of [cfg.webUrl, cfg.apiUrl]) assert.ok(['127.0.0.1','localhost'].includes(new URL(url).hostname));
  assert.ok(['localhost','127.0.0.1'].includes(cfg.host));
  const db = new Client({ host:cfg.host, port:Number(cfg.port), user:cfg.user, password:cfg.password, database:cfg.effectiveDbName });
  await db.connect();
  let browser;
  try {
    const rows = async (query, parameters) => (await db.query(query, parameters)).rows;
    assertSafeEnvironment(env, (await rows('SELECT current_database() AS name'))[0].name);
    const request = (path, token, body, key) => fetch(cfg.apiUrl + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type':'application/json', ...(token && { Authorization:'Bearer ' + token }), ...(key && { 'Idempotency-Key':key }) },
      body: JSON.stringify(body),
    });
    const account = async () => {
      const credentials = { email:'expiry-' + randomUUID() + '@example.invalid', password:randomUUID() };
      assert.equal((await request('/auth/register', null, credentials)).status, 201);
      const login = await request('/auth/login', null, credentials);
      assert.equal(login.status, 200);
      return login.json();
    };
    const buyer = await account(), other = await account();
    const [product] = await rows('INSERT INTO products(name,price) VALUES($1,30000) RETURNING id', ['Expiry ' + randomUUID()]);
    const [ingredient] = await rows("INSERT INTO ingredients(name,unit,on_hand) VALUES($1,'g',20) RETURNING id", [randomUUID()]);
    const [recipe] = await rows("INSERT INTO recipe_versions(product_id,size,version,author_id) VALUES($1,'SMALL',1,$2) RETURNING id", [product.id,buyer.user.id]);
    await rows('INSERT INTO recipe_items VALUES($1,$2,6)', [recipe.id,ingredient.id]);
    const response = await request('/orders', buyer.accessToken, { customerName:'Expiry',customerPhone:'0000000',items:[{productId:product.id,quantity:2}] }, randomUUID());
    assert.equal(response.status, 201);
    const order = await response.json();
    const balances = () => rows('SELECT on_hand,reserved FROM ingredients WHERE id=$1', [ingredient.id]);
    assert.deepEqual(await balances(), [{on_hand:'20.000',reserved:'12.000'}]);
    assert.equal((await rows('SELECT extract(epoch FROM (expires_at-("createdAt" AT TIME ZONE \'UTC\')))::int AS seconds FROM orders WHERE id=$1', [order.id]))[0].seconds, 600);

    browser = await chromium.launch();
    const ahead = await browser.newPage();
    // Browser wall clock is a day fast. The countdown must still follow the PostgreSQL window.
    await ahead.clock.setFixedTime(new Date(Date.now() + 86400000));
    await ahead.addInitScript(auth => {
      localStorage.setItem('brewlite_access_token',auth.accessToken);
      localStorage.setItem('brewlite_user',JSON.stringify(auth.user));
    }, buyer);
    await ahead.goto(cfg.webUrl + '/menu#orders');
    await ahead.getByRole('button',{name:'Thanh toán',exact:true}).click();
    const checkout = ahead.getByRole('dialog',{name:'Thanh toán đơn #' + order.id});
    await checkout.getByText(/Thời gian giữ nguyên liệu còn (9:\d\d|10:00)/).waitFor();
    assert.ok(await checkout.getByRole('button',{name:'Xác nhận thanh toán'}).isEnabled());
    await ahead.close();

    await stopApi();
    try {
      await assert.rejects(fetch(cfg.apiUrl + '/health', { signal:AbortSignal.timeout(2000) }));
      await rows("UPDATE orders SET expires_at=clock_timestamp()-interval '1 minute' WHERE id=$1", [order.id]);
      assert.deepEqual(await balances(), [{on_hand:'20.000',reserved:'12.000'}]);
    } finally {
      await startApi();
    }
    for (let attempt=0; attempt<60; attempt++) {
      if ((await rows('SELECT status FROM orders WHERE id=$1', [order.id]))[0].status === 'EXPIRED') break;
      await delay(500);
    }
    assert.deepEqual(await balances(), [{on_hand:'20.000',reserved:'0.000'}]);
    await rows("UPDATE orders SET status='EXPIRED' WHERE id=$1", [order.id]);
    const timeline = '/orders/' + order.id + '/history';
    assert.equal((await request(timeline, other.accessToken)).status, 404);
    const history = await (await request(timeline, buyer.accessToken)).json();
    assert.deepEqual(history.map(event => [event.previousStatus,event.status,event.reason]), [
      [null,'PENDING','ORDER_PLACED'],['PENDING','EXPIRED','PAYMENT_WINDOW_ELAPSED'],
    ]);
    assert.deepEqual(await rows('SELECT state FROM order_ingredient_reservations WHERE order_id=$1',[order.id]), [{state:'RELEASED'}]);
    assert.deepEqual(await rows('SELECT id FROM ingredient_movements WHERE order_id=$1',[order.id]), []);
    const late = await request('/payments', buyer.accessToken, {orderId:order.id,amount:30000*2,method:'MOMO'}, randomUUID());
    assert.equal(late.status, 409);
    const notices = '/account/order-notices';
    assert.equal((await request(notices)).status, 401);
    assert.deepEqual(await (await request(notices,other.accessToken)).json(), []);
    const [notice] = await (await request(notices,buyer.accessToken)).json();
    assert.equal(notice.orderId,order.id);
    const acknowledge = notices + '/' + notice.id + '/read';
    assert.equal((await request(acknowledge,other.accessToken,{})).status, 404);
    assert.equal((await request('/operations/orders/expiry',buyer.accessToken)).status, 403);
    await rows("UPDATE users SET role='ADMIN' WHERE id=$1 AND email=$2", [other.user.id,other.user.email]);
    const metrics = await (await request('/operations/orders/expiry',other.accessToken)).json();
    assert.ok(metrics.pendingDue >= 0 && metrics.oldestLagSeconds >= 0 && metrics.lastExpiredAt);
    const page = await browser.newPage();
    await page.addInitScript(auth => {
      localStorage.setItem('brewlite_access_token',auth.accessToken);
      localStorage.setItem('brewlite_user',JSON.stringify(auth.user));
    }, buyer);
    await page.goto(cfg.webUrl + '/menu#orders');
    const button = page.getByRole('button',{name:'Đánh dấu đã đọc cho đơn #' + order.id});
    const [receipt] = await Promise.all([
      page.waitForResponse(r=>new URL(r.url()).pathname===acknowledge && r.request().method()==='POST'),
      button.click(),
    ]);
    assert.equal(receipt.status(),204);
    await button.waitFor({state:'detached'});
    assert.deepEqual(await (await request(notices,buyer.accessToken)).json(), []);
    assert.equal((await request(acknowledge,buyer.accessToken,{})).status, 204);
    assert.equal((await (await request(timeline,buyer.accessToken)).json()).length, 2);
    console.log('Expiry during API downtime verified: restart released 12 g once, no consumption, history preserved, late payment blocked, private browser notice acknowledged.');
  } finally {
    await browser?.close();
    await db.end();
  }
}
