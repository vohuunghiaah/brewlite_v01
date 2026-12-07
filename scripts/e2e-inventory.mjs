import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { Client } from 'pg';
import { assertSafeEnvironment, getEffectiveDbConfig } from './env-safety.mjs';

const cfg = getEffectiveDbConfig();
assert.match(cfg.effectiveDbName, /^brewlite_v01_.*_test$/);
for (const url of [cfg.apiUrl, cfg.webUrl]) assert.ok(['127.0.0.1','localhost'].includes(new URL(url).hostname));
assert.ok(['localhost', '127.0.0.1'].includes(cfg.host));
const db = new Client({host:cfg.host, port:Number(cfg.port), user:cfg.user, password:cfg.password, database:cfg.effectiveDbName});
await db.connect();
try {
  const identity = await db.query('SELECT current_database() AS name');
  assertSafeEnvironment(process.env, identity.rows[0].name);
  const credentials = {email: `stock-${randomUUID()}@example.invalid`, password: randomUUID()};
  async function post(path, body) {
    const res = await fetch(cfg.apiUrl + path, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
    assert.ok(res.ok, `${path} returned ${res.status}`);
    return res.json();
  }
  const user = await post('/auth/register', credentials);
  assert.ok(Number.isInteger(user.id) && user.id > 0);
  // Only the freshly registered synthetic account may be promoted in this ephemeral DB.
  assert.equal((await db.query("UPDATE users SET role='ADMIN' WHERE id=$1 AND email=$2 RETURNING id", [user.id,credentials.email])).rowCount, 1);
  const {accessToken, user: admin} = await post('/auth/login', credentials);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:820,height:1180}});
    await page.addInitScript(({accessToken,admin}) => {
      localStorage.setItem('brewlite_access_token',accessToken);
      localStorage.setItem('brewlite_user',JSON.stringify(admin));
    }, {accessToken,admin});
    await page.goto(cfg.webUrl + '/menu#account');
    const panel = page.getByRole('region', {name:'Kho nguyên liệu'});
    const name = 'Sữa ' + randomUUID().slice(0,8);
    await panel.getByLabel('Tên nguyên liệu').fill(name);
    await panel.getByLabel('Đơn vị cơ sở').selectOption('ml');
    await panel.getByRole('button',{name:'Lưu nguyên liệu'}).click();
    await panel.getByLabel('Đơn vị phiếu').selectOption('l');
    await panel.getByLabel('Số lượng',{exact:true}).fill('1.5');
    await panel.getByLabel('Tổng giá nhập (đ)').fill('45000');
    await panel.getByLabel('Lý do').fill('Nhập kho thử nghiệm');
    await panel.getByRole('button',{name:'Ghi phiếu kho'}).click();
    await panel.getByText('Đã ghi phiếu kho.').waitFor();
    await panel.getByText('1500.000 ml',{exact:true}).first().waitFor();
    await page.reload();
    await panel.getByRole('button',{name,exact:true}).click();
    await panel.getByText(/Nhập kho thử nghiệm/).waitFor();
    assert.equal((await db.query('SELECT on_hand FROM ingredients WHERE name=$1',[name])).rows[0].on_hand,'1500.000');
    await panel.getByText('Công thức pha chế',{exact:true}).click();
    const products = await (await fetch(cfg.apiUrl+'/products')).json();
    const product = products.find(item => item.stock === 0 && item.isAvailable);
    assert.ok(product, 'Expected an enabled but unconfigured opening-menu drink');
    await panel.getByLabel('Món hoặc topping').selectOption('p:'+product.id);
    await panel.getByLabel(name+' (ml)',{exact:true}).fill('150');
    await panel.getByRole('button',{name:/Lưu phiên bản/}).click();
    await panel.getByText(/Đã lưu phiên bản/).waitFor();
    await panel.getByRole('button',{name:'Kiểm tra khả năng pha'}).click();
    await panel.getByText(/Có thể pha 10 phần/).waitFor();
    const quote = async size => post('/products/availability', {selection:{productId:product.id,size,toppings:[],quantity:1},cart:[]});
    assert.deepEqual(await quote('SMALL'),{capacity:10});
    assert.deepEqual(await quote('LARGE'),{capacity:0});
    if (process.env.SCREENSHOT_DIR) await panel.screenshot({path:process.env.SCREENSHOT_DIR+'/inventory-tablet.png'});
    console.log('Inventory browser acceptance passed: admin, ingredient, 1.5 l receipt, persisted balance and history.');
  } finally { await browser.close(); }

} finally { await db.end(); }
