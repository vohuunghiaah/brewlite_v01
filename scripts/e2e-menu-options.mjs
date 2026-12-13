import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Client} from 'pg';
import {chromium} from 'playwright';
import {assertSafeEnvironment,getEffectiveDbConfig} from './env-safety.mjs';

const cfg=getEffectiveDbConfig();
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
for(const h of [cfg.host,new URL(cfg.apiUrl).hostname,new URL(cfg.webUrl).hostname]) assert.ok(['localhost','127.0.0.1'].includes(h));
const db=new Client({host:cfg.host,port:Number(cfg.port),user:cfg.user,password:cfg.password,database:cfg.effectiveDbName});
await db.connect();
let browser,restoreSize;
try {
  const sql=async(q,p)=>(await db.query(q,p)).rows;
  assertSafeEnvironment(process.env,(await sql('SELECT current_database() AS name'))[0].name);
  const call=(method,path,session,body,key)=>fetch(cfg.apiUrl+path,{method,headers:{'Content-Type':'application/json',
    ...(session && {Authorization:'Bearer '+session.accessToken}),...(key && {'Idempotency-Key':key})},body:JSON.stringify(body)});
  async function register() {
    const credentials={email:'opt-'+randomUUID()+'@example.invalid',password:randomUUID()};
    assert.equal((await call('POST','/auth/register',null,credentials)).status,201);
    return (await call('POST','/auth/login',null,credentials)).json();
  }
  const admin=await register(),buyer=await register();
  await sql("UPDATE users SET role='ADMIN' WHERE id=$1",[admin.user.id]);
  const options=()=>call('GET','/catalog/options',admin).then(r=>r.json());
  assert.equal((await call('GET','/catalog/options',buyer)).status,403);
  assert.equal((await call('POST','/catalog/toppings',null,{})).status,401);
  const suffix=randomUUID().slice(0,8),name='Topping '+suffix,productName='Món '+suffix;
  const [product]=await sql('INSERT INTO products(name,price) VALUES($1,30000) RETURNING id',[productName]);
  const [ing]=await sql("INSERT INTO ingredients(name,unit,on_hand) VALUES($1,'g',100) RETURNING id",[productName]);
  const publish=target=>call('POST','/inventory/recipes',admin,{...target,previousVersion:0,items:[{ingredientId:ing.id,quantity:'5'}]});
  assert.equal((await publish({productId:product.id,size:'MEDIUM'})).status,201);
  browser=await chromium.launch();
  const manage=await browser.newPage();
  await manage.addInitScript(auth=>{
    localStorage.setItem('brewlite_access_token',auth.accessToken);localStorage.setItem('brewlite_user',JSON.stringify({...auth.user,role:'ADMIN'}));
  },admin);
  await manage.goto(cfg.webUrl+'/store');
  await manage.getByText('Size, topping và phụ thu',{exact:true}).click();
  await manage.getByLabel('Tên tùy chọn').fill(name);
  await manage.getByLabel('Phụ thu (đ)').fill('7500');
  await manage.getByLabel('Hiển thị khi khách chọn món').check();
  await manage.getByRole('button',{name:'Lưu tùy chọn'}).click();
  await manage.getByText('Đã lưu tùy chọn.').waitFor();
  const list=await options(),size=list.find(o=>o.code==='MEDIUM'),topping=list.find(o=>o.code===name);
  const edit=(o,changes)=>call('PUT','/catalog/options/'+o.id,admin,{label:o.label,price:o.price,active:o.active,expectedVersion:o.revision,...changes});
  restoreSize=async()=>{
    const current=(await options()).find(o=>o.id===size.id);
    if(current.price!==size.price || current.active!==size.active || current.label!==size.label) {
      assert.equal((await edit(current,{price:size.price,active:size.active,label:size.label})).status,200);
    }
  };
  assert.equal((await edit(size,{price:6500})).status,200);
  assert.equal((await edit(size,{price:4500})).status,409);
  const line={productId:product.id,size:'MEDIUM',toppings:[name],quantity:1,note:''};
  const capacity=async()=>{
    const {productId,size,toppings,quantity}=line;
    const res=await call('POST','/products/availability',null,{selection:{productId,size,toppings,quantity},cart:[]});
    assert.equal(res.status,200);return Number((await res.json()).capacity);
  };
  assert.equal(await capacity(),0);
  assert.equal((await publish({topping:name})).status,201);
  assert.equal(await capacity(),10);
  const guest=await browser.newPage();await guest.goto(cfg.webUrl+'/menu#menu');
  // Use the visible, keyboard-accessible control rather than the product heading.
  await guest.getByRole('button',{name:'Chi tiết '+productName,exact:true}).click();
  const modal=guest.getByRole('dialog',{name:'Tùy chỉnh '+productName});
  await modal.getByRole('radio',{name:size.label,exact:true}).click();
  await modal.getByLabel(name,{exact:true}).check();
  await modal.getByText(/44[.,\s]000/).first().waitFor();
  const save=revision=>call('PUT','/cart',buyer,{revision,requestId:randomUUID(),items:[line]});
  const first=await save(0);assert.equal(first.status,200);
  const cart=await first.json();assert.equal(cart.items[0].unitPrice,44000);
  const place=revision=>call('POST','/orders',buyer,{customerName:'Options test',customerPhone:'0900000000',
    items:[line],cartRevision:revision,checkoutSessionId:randomUUID()},randomUUID());
  assert.equal((await edit(topping,{price:8500})).status,200);
  const changed=await (await call('GET','/cart',buyer)).json();
  assert.equal(changed.items[0].unitPrice,45000);assert.ok(changed.warnings.some(w=>w.includes('phụ thu')));
  assert.equal((await place(cart.revision)).status,409);
  const accepted=await (await save(cart.revision)).json();
  const placed=await place(accepted.revision);assert.equal(placed.status,201);
  const order=await placed.json();assert.equal(Number(order.totalAmount),45000);
  const payable=await call('POST','/payments',buyer,{orderId:order.id,amount:45000,method:'MOMO',mockOutcome:'SUCCESS'},randomUUID());
  assert.equal(payable.status,201);
  const latest=(await options()).find(o=>o.id===size.id);
  assert.equal((await edit(latest,{active:false,price:0})).status,200);
  assert.equal(await capacity(),0);
  assert.equal((await (await call('GET','/products/'+product.id)).json()).stock,0);
  assert.ok(!(await (await call('GET','/menu-options')).json()).some(o=>o.code==='MEDIUM'));
  const snapshot=(await sql('SELECT "unitPrice",toppings FROM order_items WHERE "orderId"=$1',[order.id]))[0];
  assert.equal(Number(snapshot.unitPrice),45000);assert.deepEqual(snapshot.toppings,[name]);
  assert.equal((await sql("SELECT actor_id FROM catalog_changes WHERE entity='menu_options' AND record_id=$1 ORDER BY id DESC LIMIT 1",[size.id]))[0].actor_id,admin.user.id);
  console.log('Menu options PASS: persisted fee, recipe gate, browser 44,000, stale checkout rejected, confirmed 45,000 paid, disabled size zero capacity, history preserved.');
} finally {
  try {await restoreSize?.();} finally {await browser?.close();await db.end();}
}
