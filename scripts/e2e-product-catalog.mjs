import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { chromium } from 'playwright';
import { assertSafeEnvironment, getEffectiveDbConfig } from './env-safety.mjs';

const cfg = getEffectiveDbConfig();
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
for (const host of [cfg.host,new URL(cfg.apiUrl).hostname,new URL(cfg.webUrl).hostname]) {
  assert.ok(['localhost','127.0.0.1'].includes(host));
}
const db = new Client({host:cfg.host,port:Number(cfg.port),user:cfg.user,password:cfg.password,database:cfg.effectiveDbName});
await db.connect();
let browser;
try {
  const sql = async (query,args) => (await db.query(query,args)).rows;
  assertSafeEnvironment(process.env,(await sql('SELECT current_database() AS name'))[0].name);
  const call = (method,path,auth,body,key) => fetch(cfg.apiUrl+path,{method,
    headers:{'Content-Type':'application/json',...(auth && {Authorization:'Bearer '+auth.accessToken}),...(key && {'Idempotency-Key':key})},
    body:JSON.stringify(body)});
  async function register() {
    const credentials = {email:'catalog-'+randomUUID()+'@example.invalid',password:randomUUID()};
    assert.equal((await call('POST','/auth/register',null,credentials)).status,201);
    return (await call('POST','/auth/login',null,credentials)).json();
  }
  const admin=await register(),buyer=await register(),staff=await register();
  await sql("UPDATE users SET role='ADMIN' WHERE id=$1",[admin.user.id]);
  await sql("UPDATE users SET role='STAFF' WHERE id=$1",[staff.user.id]);
  const groups='/catalog/categories',products='/catalog/products';
  assert.equal((await call('GET',groups,null)).status,401);
  assert.equal((await call('POST',groups,staff,{name:'Nhóm'})).status,403);
  assert.equal((await call('GET','/catalog/changes',buyer)).status,403);
  const suffix=randomUUID().slice(0,8), groupName='Theo mùa '+suffix, name='Thức uống '+suffix;
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(auth=>{
    localStorage.setItem('brewlite_access_token',auth.accessToken);
    localStorage.setItem('brewlite_user',JSON.stringify({...auth.user,role:'ADMIN'}));
  },admin);
  await page.goto(cfg.webUrl+'/store');
  await page.getByText('Thực đơn và giá bán',{exact:true}).click();
  await page.getByLabel('Tên nhóm món').fill(groupName);
  await page.getByRole('button',{name:'Lưu nhóm món',exact:true}).click();
  await page.getByText('Đã lưu nhóm món.',{exact:true}).waitFor();
  const [group]=await sql('SELECT * FROM product_categories WHERE name=$1',[groupName]);
  await page.getByLabel('Tên món',{exact:true}).fill(name);
  await page.getByLabel('Nhóm của món').selectOption(String(group.id));
  await page.getByLabel('Giá bán (đ)').fill('30000');
  await page.getByLabel('Cho phép đặt khi đủ nguyên liệu').check();
  await page.getByRole('button',{name:'Lưu món',exact:true}).click();
  await page.getByText('Đã lưu món.',{exact:true}).waitFor();
  const [p]=await sql('SELECT id,version FROM products WHERE name=$1',[name]);
  const detail=()=>call('GET','/products/'+p.id).then(r=>r.json());
  const initial=await detail();
  assert.equal(initial.stock,0); assert.equal(initial.categoryName,groupName);
  assert.equal((await call('PUT',groups+'/'+group.id,admin,{name:groupName,expectedVersion:group.revision,active:false})).status,409);
  assert.equal((await call('POST',groups,admin,{name:groupName.toUpperCase()})).status,409);
  const [ing]=await sql("INSERT INTO ingredients(name,unit,on_hand) VALUES($1,'g',30) RETURNING id",[name]);
  const [recipe]=await sql("INSERT INTO recipe_versions(product_id,size,version,author_id) VALUES($1,'SMALL',1,$2) RETURNING id",[p.id,admin.user.id]);
  await sql('INSERT INTO recipe_items VALUES($1,$2,5)',[recipe.id,ing.id]);
  const line={productId:p.id,size:'SMALL',quantity:1,toppings:[],note:''};
  const placed=await call('POST','/orders',buyer,{customerName:'Catalog test',customerPhone:'0900000000',items:[line],checkoutSessionId:randomUUID()},randomUUID());
  assert.equal(placed.status,201); const order=await placed.json();
  assert.equal((await call('PUT','/cart',buyer,{revision:0,requestId:randomUUID(),items:[line]})).status,200);
  await page.getByRole('button',{name:'Tải lại danh mục'}).click();
  await page.getByText('Đã tải lại danh mục.').waitFor();
  const before=await detail();
  await page.getByLabel('Giá bán (đ)').fill('35000');
  const edit=page.waitForResponse(r=>r.request().method()==='PUT' && new URL(r.url()).pathname===products+'/'+p.id);
  await page.getByRole('button',{name:'Lưu món',exact:true}).click();
  assert.equal((await edit).status(),200);
  const stale={name,description:'',categoryId:group.id,isAvailable:true,price:31000,expectedVersion:before.version};
  assert.equal((await call('PUT',products+'/'+p.id,admin,stale)).status,409);
  const cart=await (await call('GET','/cart',buyer)).json();
  assert.equal(cart.items[0].unitPrice,35000); assert.ok(cart.warnings.some(w=>w.includes('đổi giá')));
  const [previous]=await sql('SELECT "totalAmount" FROM orders WHERE id=$1',[order.id]);
  assert.equal(Number(previous.totalAmount),30000);
  const [history]=await sql("SELECT * FROM catalog_changes WHERE entity='products' AND record_id=$1 ORDER BY id DESC",[p.id]);
  assert.equal(history.actor_id,admin.user.id);assert.equal(Number(history.before_value.price),30000);assert.equal(Number(history.after_value.price),35000);
  const guest=await browser.newPage();
  await guest.goto(cfg.webUrl+'/menu#menu');
  await guest.getByRole('button',{name:groupName,exact:true}).click();
  await guest.getByText(name,{exact:true}).first().waitFor();
  const current=await detail();
  assert.equal((await call('PUT',products+'/'+p.id,admin,{...stale,expectedVersion:current.version,isAvailable:false,price:35000})).status,200);
  assert.ok((await (await call('GET','/cart',buyer)).json()).warnings.some(w=>w.includes('ngừng bán')));
  console.log('Catalog PASS: role boundaries, admin browser create/edit, zero capacity without a recipe, menu category, version conflict, cart repricing, order snapshot and actor audit.');
} finally {
  await browser?.close();
  await db.end();
}
