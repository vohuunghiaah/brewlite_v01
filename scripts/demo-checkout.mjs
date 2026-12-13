// Offline customer journey against the built Next.js UI. No real credentials,
// databases, payment services, browser profiles or public network requests.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const web = join(root, 'apps', 'web');
if (!existsSync(join(web, '.next', 'BUILD_ID'))) throw Error('Run npm run build:frontend first.');
const next = createRequire(join(web, 'package.json'))('next');
const results = join(root, 'test-results');
mkdirSync(results, {recursive:true});
const output = mkdtempSync(join(results, 'checkout-demo-'));
process.env.NEXT_TELEMETRY_DISABLED = '1';
const app = next({ dev: false, dir: web, hostname: '127.0.0.1' });
let server, browser;

async function launch() {
  for (const channel of [undefined, 'chrome', 'msedge']) {
    try { return await chromium.launch({ headless: true, channel }); }
    catch (error) { if (channel === 'msedge') throw error; }
  }
}

async function run(origin, width, height) {
  const context = await browser.newContext({
    viewport: {width, height}, locale:'vi-VN', serviceWorkers:'block',
    storageState: {cookies:[], origins:[{origin,localStorage:[
      {name:'brewlite_access_token',value:'only-a-browser-fixture'},
      {name:'brewlite_user',value:JSON.stringify({id:713,email:'demo@example.invalid'})},
    ]}]},
  });
  // 200 g of the shared ingredient, 20 g per cup. This is a UI fixture,
  // not a stock mutation or a substitute for the PostgreSQL reservation tests.
  let reserved = 0;
  let cart = {revision:0,items:[],warnings:[]};
  let order;
  let orderKey;
  let creations = 0;
  const attempts = [];
  const errors = [];
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => errors.push(e.message));
  const product = { id:1, name:'Cà phê Latte', description:'Sữa tươi và espresso',
    categoryName:'Espresso & Cold Brew', imageUrl:'https://fixture.invalid/coffee', price:45000, isAvailable:true };
  const stock = () => Math.floor((200 - reserved) / 20);
  const images = new Set(['coffee','tea','bakery']);
  await page.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === origin && !url.pathname.startsWith('/api/')) return route.continue();
    if (req.resourceType() === 'image') {
      const photo = url.pathname.slice(1);
      if (url.host !== 'fixture.invalid' || !images.has(photo)) return route.abort();
      return route.fulfill({contentType:'image/jpeg',path:join(web,'public','products',photo+'-001.jpg')});
    }
    if (!['fetch','xhr','preflight'].includes(req.resourceType()) && req.method() !== 'OPTIONS') return route.abort();
    const headers = {'access-control-allow-origin':origin,'access-control-allow-methods':'GET, POST, PUT, OPTIONS',
      'access-control-allow-headers':'content-type, authorization, idempotency-key, cache-control, pragma'};
    if (req.method() === 'OPTIONS') return route.fulfill({status:204,headers});
    const send = json => route.fulfill({headers,json});
    const path = url.pathname.replace(/^\/api\//,'/');
    const body = req.postDataJSON();
    try {
      if (path === '/products') return send([
        {...product,stock:stock(),recipeCapacity:stock()},
        {id:2,name:'Trà đào',description:'Trà đen, đào và cam tươi',categoryName:'Trà trái cây',
          imageUrl:'https://fixture.invalid/tea',price:39000,isAvailable:true,stock:18,recipeCapacity:18},
        {id:3,name:'Bánh sừng bò',description:'Bánh ngàn lớp bơ',categoryName:'Bánh ngọt',
          imageUrl:'https://fixture.invalid/bakery',price:32000,isAvailable:true,stock:6,recipeCapacity:6},
        {id:4,name:'Bánh hạnh nhân',description:'Bơ và hạnh nhân lát',categoryName:'Bánh ngọt',
          imageUrl:'https://fixture.invalid/bakery',price:35000,isAvailable:false,stock:0,recipeCapacity:0},
      ]);
      if (path === '/products/availability') return send({capacity:Math.max(0,stock()-body.cart.reduce((a,i)=>a+i.quantity,0))});
      if (path === '/cart') {
        if (req.method() === 'PUT') {
          assert.equal(body.revision,cart.revision);
          cart = {revision:cart.revision+1, warnings:[], items:body.items.map(item => ({
            ...item,key:'1__SMALL____',productName:product.name,imageUrl:product.imageUrl,
            basePrice:product.price,unitPrice:product.price,subtotal:product.price*item.quantity,
          }))};
        }
        return send(cart);
      }
      if (path === '/account/order-notices') return send([]);
      if (path === '/orders' && req.method() === 'POST') {
        assert.equal(++creations,1);
        orderKey = req.headers()['idempotency-key'];
        assert.ok(orderKey && body.checkoutSessionId);
        assert.equal(body.cartRevision,cart.revision);
        assert.equal(cart.items[0]?.quantity,1);
        reserved = 20;
        order = {id:410,userId:713,totalAmount:'45000.00',status:'PENDING',payable:true,paymentMode:'sandbox',
          items:cart.items,pickupMethod:'AT_COUNTER',createdAt:new Date().toISOString(),
          expiresAt:new Date(Date.now()+600000).toISOString()};
        return send(order);
      }
      if (order && [`/orders/checkouts/${orderKey}`,'/orders/410'].includes(path)) return send({...order,serverTime:new Date().toISOString()});
      if (path === '/orders/me') return send(order ? [order] : []);
      if (path === '/payments' && req.method() === 'POST') {
        assert.equal(body.orderId,410);
        assert.equal(body.method,'MOMO');
        assert.equal(body.amount,45000);
        assert.equal(req.headers()['idempotency-key'],body.idempotencyKey);
        attempts.push(body.idempotencyKey);
        if (attempts.length === 1) return send({status:'PENDING',message:'Đang đối soát đơn thử nghiệm.'});
        assert.equal(attempts[1],attempts[0]);
        order = {...order,orderCode:'#BL-0410',payable:false,status:'PAID'};
        cart = {revision:cart.revision+1,items:[],warnings:[]};
        return send({success:true,status:'SUCCESS',order});
      }
      throw Error('Unmocked UI request: ' + req.method() + ' ' + path);
    } catch (e) {
      errors.push(e.message);
      return route.fulfill({status:400,headers,json:{message:e.message}});
    }
  });
  const button = name => page.getByRole('button',{name,exact:typeof name === 'string'});
  const shot = async label => {
    const overflow = await page.evaluate(()=>document.documentElement.scrollWidth > window.innerWidth+1);
    assert.equal(overflow,false,'Horizontal overflow: '+label);
    await page.screenshot({path:join(output, width+'-'+label+'.png'),animations:'disabled'});
  };
  try {
    await page.goto(origin+'/');
    await page.getByText('Đang phục vụ').waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const w of (width === 1366 ? [320, 375, 768, 1024, 1440, width] : [width])) {
      await page.setViewportSize({width:w,height});
      const ok = await page.evaluate(() => {
        const controls = Array.from(document.querySelectorAll('main button, header nav a, header .cartSummary'));
        const nav = document.querySelector('header nav');
        const links = nav.querySelectorAll('a');
        const center = (links[0].getBoundingClientRect().left+links[links.length-1].getBoundingClientRect().right)/2;
        return Math.abs(center - document.documentElement.clientWidth/2)<2 && controls.every(el => {
          const r=el.getBoundingClientRect();
          return r.left>=-1 && r.right<=innerWidth+1 && r.height>=40 && r.width>0;
        });
      });
      assert.ok(ok,'Header alignment or inaccessible home control: '+w);
    }
    await page.waitForFunction(() => [...document.images].every(img => img.complete && img.naturalWidth));
    await shot('00-home');
    await button('Khám phá thực đơn').click();
    await page.getByText(/Còn 10 ly/).first().waitFor();
    await page.getByText(/Hết hàng/).first().waitFor();
    await page.waitForFunction(() => [...document.images].every(img => img.complete && img.naturalWidth));
    await shot('01-stock');
    const filter=page.getByRole('checkbox',{name:'Chỉ món còn bán'});
    await filter.check();
    assert.equal(await page.locator('article').count(),3);
    const search=page.getByRole('searchbox');
    await search.fill('đào');
    assert.equal(await page.locator('article').count(),1);
    await search.fill('hạnh nhân');
    await button('Xóa bộ lọc tìm kiếm').click();
    assert.equal(await page.locator('article').count(),4);
    assert.equal(await filter.isChecked(),false);
    await button('Bánh ngọt').click();
    assert.equal(await page.locator('article').count(),2);
    await button('Tất cả').click();
    await button('Thêm nhanh Cà phê Latte vào giỏ').click();
    await button(/Giỏ hàng: 1 món/).click();
    await button('Tiếp tục đặt hàng').click();
    await page.locator('#customerName').fill('Khách thử nghiệm');
    await page.locator('#customerPhone').fill('0900000000');
    await button('Xác nhận đặt hàng').click();
    const pay = button('Tiếp tục thanh toán đơn #410');
    await pay.waitFor();
    await shot('02-reserved');
    await pay.click();
    const method = page.getByRole('radio',{name:'Ví MoMo'});
    await page.getByRole('radio',{name:/VietQR/}).focus();
    await page.keyboard.press('ArrowDown');
    assert.ok(await method.isChecked());
    await page.keyboard.press('Escape');
    await pay.waitFor();
    assert.ok(await pay.evaluate(el=>document.activeElement===el));
    await pay.click();
    await button('Xác nhận thanh toán').click();
    await page.getByText('Đang đối soát đơn thử nghiệm.').waitFor();
    // A cart may have changed elsewhere; the original order still owns its amount.
    cart = {revision:cart.revision+1,items:[],warnings:[]};
    await page.reload();
    await page.getByText(/Còn 9 ly/).first().waitFor();
    await button(/Giỏ hàng: 0 món/).click();
    await pay.click();
    assert.ok(await method.isChecked());
    await shot('03-recovered');
    await button('Xác nhận thanh toán').click();
    await page.getByRole('dialog',{name:'#BL-0410'}).waitFor();
    await shot('04-ticket');
    assert.equal(creations,1);
    assert.equal(attempts.length,2);
    assert.equal(new Set(attempts).size,1);
    assert.deepEqual(errors,[]);
    console.log(width+'px PASS: inventory → cart → reserved → retry after reload → ticket; 1 order, 1 payment key.');
  } catch (e) {
    console.error(errors);
    await page.screenshot({path:join(output,width+'-failed.png')}).catch(()=>{});
    throw e;
  } finally { await context.close(); }
}

try {
  console.log('Browser demo (synthetic API only). Screenshots:',output);
  await app.prepare();
  server = createServer(app.getRequestHandler());
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  browser = await launch();
  for (const [width,height] of [[1366,900],[390,844]]) {
    await run('http://127.0.0.1:'+server.address().port,width,height);
  }
} finally {
  await browser?.close();
  server?.closeAllConnections();
  server?.close();
  await app.close();
}
