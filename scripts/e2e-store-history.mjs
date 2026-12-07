import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Client} from 'pg';
import {chromium} from 'playwright';
import {assertSafeEnvironment,getEffectiveDbConfig} from './env-safety.mjs';

const cfg=getEffectiveDbConfig();
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
for(const h of [cfg.host,new URL(cfg.apiUrl).hostname,new URL(cfg.webUrl).hostname]) assert.ok(['localhost','127.0.0.1'].includes(h));
const db=new Client({host:cfg.host,port:Number(cfg.port),user:cfg.user,password:cfg.password,database:cfg.effectiveDbName});
await db.connect();let browser;
try {
  const sql=async(q,p)=>(await db.query(q,p)).rows;
  assertSafeEnvironment(process.env,(await sql('SELECT current_database() db'))[0].db);
  const call=(m,path,user,b,key)=>fetch(cfg.apiUrl+path,{method:m,headers:{'Content-Type':'application/json',
    ...(user && {Authorization:'Bearer '+user.accessToken}),...(key && {'Idempotency-Key':key})},body:JSON.stringify(b)});
  async function account() {
    const credentials={email:'audit-'+randomUUID()+'@example.invalid',password:randomUUID()};
    assert.equal((await call('POST','/auth/register',null,credentials)).status,201);
    return (await call('POST','/auth/login',null,credentials)).json();
  }
  const admin=await account(),staff=await account(),buyer=await account();
  await sql("UPDATE users SET role='ADMIN' WHERE id=$1",[admin.user.id]);
  await sql("UPDATE users SET role='STAFF' WHERE id=$1",[staff.user.id]);
  const suffix=randomUUID().slice(0,8),name='Khách kiểm thử '+suffix;
  assert.equal((await call('GET','/store/audit',null)).status,401);
  assert.equal((await call('GET','/store/audit',staff)).status,403);
  assert.equal((await call('GET','/store/orders',buyer)).status,403);
  assert.equal((await call('GET','/store/audit?cursor=abcd',admin)).status,400);
  await sql('BEGIN');
  try {
    await sql("SELECT set_config('brewlite.catalog_actor',$1,true)",[String(admin.user.id)]);
    await sql("INSERT INTO product_categories(name) SELECT $1 || i FROM generate_series(1,31) i",['QA '+suffix+'-']);
    await sql('COMMIT');
  } catch(e){await sql('ROLLBACK');throw e;}
  const query='/store/audit?source=CATALOG&actorId='+admin.user.id;
  const first=await (await call('GET',query,admin)).json();
  assert.equal(first.items.length,30);
  const second=await (await call('GET',query+'&cursor='+first.next,admin)).json();
  assert.equal(second.items.length,1);assert.equal(second.next,null);
  assert.equal(new Set([...first.items,...second.items].map(e=>e.event_key)).size,31);
  const [p]=await sql('INSERT INTO products(name,price) VALUES($1,30000) RETURNING id',[name]);
  const [ing]=await sql("INSERT INTO ingredients(name,unit,on_hand) VALUES($1,'g',30) RETURNING id",[name]);
  const [recipe]=await sql("INSERT INTO recipe_versions(product_id,size,version,author_id) VALUES($1,'SMALL',1,$2) RETURNING id",[p.id,admin.user.id]);
  await sql('INSERT INTO recipe_items VALUES($1,$2,5)',[recipe.id,ing.id]);
  async function place() {
    const res=await call('POST','/orders',buyer,{customerName:name,customerPhone:'0900000000',items:[{productId:p.id,quantity:1}],checkoutSessionId:randomUUID()},randomUUID());
    assert.equal(res.status,201);return res.json();
  }
  const pending=await place(),paid=await place();
  assert.equal((await call('POST','/payments',buyer,{orderId:paid.id,amount:30000,method:'MOMO',mockOutcome:'SUCCESS'},randomUUID())).status,201);
  const cancel=id=>'/store/orders/'+id+'/cancel';
  assert.equal((await call('POST',cancel(paid.id),admin,{reason:'Kiểm thử'})).status,409);
  assert.equal((await call('POST',cancel(pending.id),staff,{reason:'Kiểm thử'})).status,403);
  assert.equal((await call('POST',cancel(pending.id),admin,{reason:'  '})).status,400);
  const detail=await (await call('GET','/store/orders/'+paid.id,admin)).json();
  assert.equal(detail.order.canCancel,false);
  assert.ok(!('pickup_code' in detail.order));assert.ok(!('customerPhone' in detail.order));
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:810,height:1080}});
  await page.addInitScript(auth=>{localStorage.setItem('brewlite_access_token',auth.accessToken);
    localStorage.setItem('brewlite_user',JSON.stringify({...auth.user,role:'ADMIN'}));},admin);
  await page.goto(cfg.webUrl+'/store');
  await page.getByText('Tra cứu và quản lý đơn hàng',{exact:true}).click();
  await page.getByLabel('Mã đơn hoặc tên khách').fill(name);
  await page.getByRole('combobox',{name:/^Trạng thái đơn/}).selectOption('PENDING');
  await page.getByRole('button',{name:'Tìm đơn',exact:true}).click();
  await page.getByRole('button',{name:new RegExp('^Đơn #'+pending.id+' ·')}).click();
  const section=page.getByRole('region',{name:'Chi tiết đơn quản trị'});
  await section.getByLabel('Lý do hủy đơn').fill('Khách đổi giờ nhận');
  await section.getByRole('button',{name:'Hủy đơn chưa thu tiền'}).click();
  await section.getByRole('button',{name:'Xác nhận hủy đơn'}).click();
  await page.getByText('Đã hủy đơn.',{exact:true}).waitFor();
  await section.getByText('Diễn biến đơn hàng',{exact:true}).click();
  await section.getByText('Quản trị hủy đơn · Đã hủy',{exact:true}).waitFor();
  assert.equal((await call('POST',cancel(pending.id),admin,{reason:'Khách đổi giờ nhận'})).status,200);
  const [balance]=await sql('SELECT on_hand,reserved FROM ingredients WHERE id=$1',[ing.id]);
  assert.equal(Number(balance.on_hand),25);assert.equal(Number(balance.reserved),0);
  const logs=await (await call('GET','/store/audit?orderId='+pending.id,admin)).json();
  assert.equal(logs.items.filter(e=>e.source==='ADMIN_CANCEL' && e.actor_id===admin.user.id).length,1);
  await page.getByText('Nhật ký vận hành',{exact:true}).click();
  const audit=page.locator('details').filter({has:page.locator('summary').filter({hasText:/^Nhật ký vận hành$/})});
  await audit.getByLabel('Nghiệp vụ').selectOption('CATALOG');
  await audit.getByLabel('ID người thực hiện').fill(String(admin.user.id));
  await audit.getByRole('button',{name:'Lọc nhật ký'}).click();
  await audit.getByRole('button',{name:'Sự kiện trước đó'}).click();
  await audit.getByRole('button',{name:'Về đầu nhật ký'}).waitFor();
  assert.equal(await audit.locator('ol > li').count(),1);
  await page.getByRole('combobox',{name:/^Trạng thái đơn/}).selectOption('PAID');
  await page.getByRole('button',{name:'Tìm đơn',exact:true}).click();
  await page.getByRole('button',{name:new RegExp('^Đơn #'+paid.id+' ·')}).click();
  await section.getByRole('link',{name:'Chuyển trạng thái đơn #'+paid.id,exact:true}).click();
  const focused=page.getByRole('article',{name:'Đơn #'+paid.id,exact:true});
  await focused.getByRole('button',{name:'Nhận đơn',exact:true}).click();
  await focused.getByRole('button',{name:'Bắt đầu pha',exact:true}).click();
  await focused.getByRole('button',{name:'Pha xong',exact:true}).click();
  await focused.getByLabel('Mã nhận của khách').waitFor();
  assert.equal(await page.getByRole('article').count(),1);
  const ready=await (await call('GET','/orders/'+paid.id,buyer)).json();
  assert.equal(ready.status,'READY');
  await focused.getByLabel('Mã nhận của khách').fill(ready.pickupCode);
  await focused.getByRole('button',{name:'Xác nhận giao',exact:true}).click();
  await page.getByText('Đã giao đồ uống. Đơn #'+paid.id+' đã hoàn tất.',{exact:true}).waitFor();
  assert.equal((await (await call('GET','/orders/'+paid.id,buyer)).json()).status,'COMPLETED');
  await page.getByRole('link',{name:'Xem toàn bộ hàng đợi'}).click();
  await page.getByRole('heading',{name:'Hàng đợi pha chế',exact:true}).waitFor();
  console.log('Store history PASS: role isolation, 31 same-time events without gaps, browser order lookup, conditional cancellation, hold released once, paid order preserved, actor history.');
}finally {await browser?.close();await db.end();}
