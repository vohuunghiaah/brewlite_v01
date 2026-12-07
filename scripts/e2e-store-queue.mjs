import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { chromium } from 'playwright';
import { assertSafeEnvironment, getEffectiveDbConfig } from './env-safety.mjs';

const cfg=getEffectiveDbConfig();
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
for (const url of [cfg.apiUrl,cfg.webUrl]) assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname));
assert.ok(['localhost','127.0.0.1'].includes(cfg.host));
const db=new Client({host:cfg.host,port:Number(cfg.port),user:cfg.user,password:cfg.password,database:cfg.effectiveDbName});
await db.connect();
let browser;
try {
  const rows=async(sql,args)=>(await db.query(sql,args)).rows;
  assertSafeEnvironment(process.env,(await rows('SELECT current_database() AS name'))[0].name);
  const api=(path,token,body,key)=>fetch(cfg.apiUrl+path,{method:body===undefined?'GET':'POST',
    headers:{'Content-Type':'application/json',...(token && {Authorization:'Bearer '+token}),...(key && {'Idempotency-Key':key})},body:JSON.stringify(body)});
  const register=async()=>{
    const login={email:'store-'+randomUUID()+'@example.invalid',password:randomUUID()};
    assert.equal((await api('/auth/register',null,login)).status,201);
    return {login,...await (await api('/auth/login',null,login)).json()};
  };
  const admin=await register(),staff=await register(),buyer=await register();
  await rows("UPDATE users SET role='ADMIN' WHERE id=$1 AND email=$2",[admin.user.id,admin.user.email]);
  const role=(token,email,newRole)=>api('/store/accounts/role',token,{email,role:newRole});
  assert.equal((await role(admin.accessToken,admin.user.email,'CUSTOMER')).status,409);
  assert.equal((await api('/store/queue',buyer.accessToken)).status,403);
  assert.equal((await role(admin.accessToken,staff.user.email,'STAFF')).status,200);
  assert.equal((await role(staff.accessToken,staff.user.email,'ADMIN')).status,403);
  assert.equal((await api('/store/queue',staff.accessToken)).status,200);
  const [ing]=await rows("INSERT INTO ingredients(name,unit,on_hand,low_stock) VALUES($1,'g',10,10) RETURNING id",[randomUUID()]);
  const [product]=await rows('INSERT INTO products(name,price) VALUES($1,30000) RETURNING id',['Store '+randomUUID()]);
  const [recipe]=await rows("INSERT INTO recipe_versions(product_id,size,version,author_id) VALUES($1,'SMALL',1,$2) RETURNING id",[product.id,admin.user.id]);
  await rows('INSERT INTO recipe_items VALUES($1,$2,2)',[recipe.id,ing.id]);
  const placed=await api('/orders',buyer.accessToken,{customerName:'Store buyer',customerPhone:'000000',items:[{productId:product.id,quantity:1,note:'ít đá'}]},randomUUID());
  assert.equal(placed.status,201);
  const order=await placed.json();
  const action=(token,step,more={},requestId=randomUUID())=>api('/store/orders/'+order.id+'/actions',token,{action:step,requestId,...more});
  assert.equal((await action(staff.accessToken,'ACCEPT')).status,404);
  assert.equal((await api('/payments',buyer.accessToken,{orderId:order.id,method:'MOMO',amount:30000,mockOutcome:'SUCCESS'},randomUUID())).status,201);
  const owned=await (await api('/orders/'+order.id,buyer.accessToken)).json();
  assert.match(owned.pickupCode,/^[A-F0-9]{10}$/);
  const queue=await (await api('/store/queue?after='+(order.id-1),staff.accessToken)).json();
  const ticket=queue.orders.find(item=>item.id===order.id);
  assert.ok(ticket && !('pickupCode' in ticket) && !('customerPhone' in ticket));
  const [timing]=await rows('SELECT expires_at FROM orders WHERE id=$1',[order.id]);
  assert.equal(Date.parse(timing.expires_at.toISOString())-Date.parse(ticket.createdAt),600000,
    'Queue timestamp must preserve the UTC instant even when Node uses a non-UTC timezone');
  const alert=(await (await api('/store/stock-alerts',staff.accessToken)).json()).find(row=>row.id===ing.id);
  assert.equal(alert.available,'8.000'); assert.ok(!('unit_cost' in alert));
  assert.equal((await action(buyer.accessToken,'ACCEPT')).status,403);
  assert.equal((await action(staff.accessToken,'START')).status,409);
  const key=randomUUID();
  const claimed=await Promise.all([action(staff.accessToken,'ACCEPT',{},key),action(admin.accessToken,'ACCEPT')]);
  assert.deepEqual(claimed.map(item=>item.status).sort(),[200,409]);
  if (claimed[0].status===200) assert.equal((await action(staff.accessToken,'ACCEPT',{},key)).status,200);

  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:820,height:1180}});
  const customerPage=await browser.newPage();
  await customerPage.addInitScript(auth=>{
    localStorage.setItem('brewlite_access_token',auth.accessToken);
    localStorage.setItem('brewlite_user',JSON.stringify(auth.user));
  },buyer);
  await customerPage.goto(cfg.webUrl+'/menu#orders');
  await customerPage.getByRole('article',{name:owned.orderCode,exact:true}).getByRole('button',{name:/Xem vé xác nhận/}).click();
  const customerTicket=customerPage.getByRole('dialog',{name:owned.orderCode,exact:true});
  await customerTicket.getByText(owned.pickupCode,{exact:true}).waitFor();
  const auth=await (await api('/auth/login',null,staff.login)).json();
  await page.addInitScript(session=>{
    localStorage.setItem('brewlite_access_token',session.accessToken);
    localStorage.setItem('brewlite_user',JSON.stringify(session.user));
  },auth);
  await page.goto(cfg.webUrl+'/store');
  const card=page.getByRole('article',{name:'Đơn #'+order.id,exact:true});
  await page.getByRole('article').first().waitFor();
  while (!(await card.count())) {
    const more=page.getByRole('button',{name:'Xem các đơn tiếp theo'});
    assert.ok(await more.count(),'Missing test order in paged queue');
    const updated=page.waitForResponse(res=>res.url().includes('/store/queue?after=') && res.status()===200);
    await more.click(); await updated;
    await page.getByText(/Chờ nhận đơn|Đã nhận đơn|Đang pha chế|Chờ giao đồ uống/).first().waitFor();
  }
  await card.getByRole('button',{name:'Báo sự cố'}).click();
  await card.getByLabel('Nội dung sự cố').fill('Kiểm tra lại ghi chú tại quầy');
  assert.equal(await page.getByRole('navigation',{name:'Lối tắt quản trị'}).count(),0);
  const filters=page.getByRole('group',{name:'Trạng thái trên trang này'});
  await filters.getByRole('button',{name:/Chờ giao/}).click();
  await card.waitFor({state:'hidden'});
  await filters.getByRole('button',{name:/Chờ pha/}).click();
  assert.equal(await card.getByLabel('Nội dung sự cố').inputValue(),'Kiểm tra lại ghi chú tại quầy');
  await filters.getByRole('button',{name:/Tất cả/}).click();
  if (process.env.SCREENSHOT_DIR) await page.screenshot({path:process.env.SCREENSHOT_DIR+'/staff-overview-tablet.png'});
  await card.getByRole('button',{name:'Ghi sự cố'}).click();
  await card.getByText('Đã ghi sự cố.').waitFor();
  await card.getByText(/Sự cố gần nhất/).waitFor();
  if (process.env.SCREENSHOT_DIR) await card.screenshot({path:process.env.SCREENSHOT_DIR+'/staff-order-tablet.png'});
  await card.getByRole('button',{name:'Bắt đầu pha'}).click();
  await card.getByRole('button',{name:'Pha xong'}).click();
  const field=card.getByLabel('Mã nhận của khách');
  await field.fill(owned.pickupCode==='0000000000'?'1111111111':'0000000000');
  await card.getByRole('button',{name:'Xác nhận giao'}).click();
  await card.getByText('Mã nhận đồ uống không khớp.').waitFor();
  assert.equal((await (await api('/orders/'+order.id,buyer.accessToken)).json()).status,'READY');
  await customerPage.bringToFront();
  await customerTicket.getByText('Sẵn sàng nhận đồ uống',{exact:true}).first().waitFor();
  await page.bringToFront();
  await field.fill(owned.pickupCode);
  await card.getByRole('button',{name:'Xác nhận giao'}).click();
  await card.waitFor({state:'detached'});
  const completed=await (await api('/orders/'+order.id,buyer.accessToken)).json();
  await customerPage.bringToFront();
  await customerTicket.getByText('Đơn hàng hoàn tất',{exact:true}).waitFor();
  assert.equal(completed.status,'COMPLETED'); assert.ok(!completed.pickupCode);
  assert.deepEqual((await rows('SELECT action FROM store_order_actions WHERE order_id=$1 ORDER BY id',[order.id])).map(a=>a.action),
    ['ACCEPT','INCIDENT','START','READY','PICKUP_REJECTED','HANDOVER']);
  assert.equal((await role(admin.accessToken,staff.user.email,'CUSTOMER')).status,200);
  assert.equal((await api('/store/queue',staff.accessToken)).status,403);
  await page.bringToFront();
  await page.reload();
  await page.getByRole('alert').filter({hasText:'không còn quyền'}).waitFor();
  assert.equal(await page.getByRole('article').count(),0);
  assert.equal((await rows('SELECT count(*)::int AS n FROM account_role_history WHERE subject_id=$1',[staff.user.id]))[0].n,2);
  console.log('Store operations passed: live role changes, private pickup code, concurrent acceptance, incident, tablet preparation and verified handover.');
} finally { await browser?.close(); await db.end(); }
