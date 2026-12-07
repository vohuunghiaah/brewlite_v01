import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright';
import {Client} from 'pg';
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
  const call=async(path,token,body,method=body?'POST':'GET')=>{
    const response=await fetch(cfg.apiUrl+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});
    return {status:response.status,data:await response.json()};
  };
  async function account() {
    const credentials={email:'cart-'+randomUUID()+'@example.invalid',password:randomUUID()};
    assert.equal((await call('/auth/register',null,credentials)).status,201);
    const auth=await call('/auth/login',null,credentials);
    assert.equal(auth.status,200);
    return {...auth.data,credentials};
  }
  const buyer=await account(), stranger=await account();
  const product=(await db.query('INSERT INTO products(name,price) VALUES($1,35000) RETURNING id,name',['Giỏ '+randomUUID().slice(0,8)])).rows[0];
  const ing=(await db.query("INSERT INTO ingredients(name,unit,on_hand) VALUES($1,'ml',1000) RETURNING id",[randomUUID()])).rows[0];
  for (const size of ['SMALL','LARGE']) {
    const recipe=(await db.query('INSERT INTO recipe_versions(product_id,size,version,author_id) VALUES($1,$2,1,$3) RETURNING id',[product.id,size,buyer.user.id])).rows[0];
    await db.query('INSERT INTO recipe_items VALUES($1,$2,50)',[recipe.id,ing.id]);
  }
  assert.equal((await call('/cart',null)).status,401);
  assert.equal((await call('/cart',stranger.accessToken,{userId:buyer.user.id,revision:0,requestId:randomUUID(),items:[]},'PUT')).status,400);
  browser=await chromium.launch();
  const device=async()=>{
    const context=await browser.newContext({viewport:{width:1440,height:900}});
    const page=await context.newPage();
    await page.goto(cfg.webUrl+'/menu');
    return page;
  };
  const login=async(page,person)=>{
    await page.getByRole('button',{name:'Đăng nhập tài khoản',exact:true}).click();
    const dialog=page.getByRole('dialog',{name:/chào mừng/i});
    await dialog.getByLabel(/email/i).fill(person.credentials.email);
    await dialog.getByLabel(/mật khẩu/i).first().fill(person.credentials.password);
    await dialog.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    await page.getByText(person.credentials.email,{exact:true}).first().waitFor();
  };
  const first=await device();
  await first.getByRole('button',{name:'Thêm nhanh '+product.name+' vào giỏ'}).click();
  await first.getByRole('button',{name:/Giỏ hàng: 1 món/i}).waitFor();
  await login(first,buyer);
  const open=first.getByRole('button',{name:/Giỏ hàng: 1 món/i});
  await open.click();
  const drawer=first.getByRole('dialog',{name:/giỏ hàng của bạn/i});
  await drawer.getByRole('button',{name:'Sửa món'}).click();
  await drawer.getByRole('combobox',{name:'Size',exact:true}).selectOption('LARGE');
  await drawer.getByLabel('Ghi chú món').fill('Ít đá, mang đi');
  await drawer.getByRole('button',{name:'Lưu thay đổi'}).click();
  await drawer.getByText(/Ít đá, mang đi/).waitFor();
  await drawer.getByRole('button',{name:/Đóng giỏ hàng/i}).click();
  await first.getByRole('button',{name:'Đăng xuất',exact:true}).click();
  await first.getByRole('button',{name:/Giỏ hàng: 0 món/i}).waitFor();
  assert.equal(await first.evaluate(()=>sessionStorage.getItem('brewlite_guest_cart_v2')),null);
  const remote=(await call('/cart',buyer.accessToken)).data;
  assert.equal(remote.items.length,1);
  assert.equal(remote.items[0].size,'LARGE');
  assert.equal(remote.items[0].note,'Ít đá, mang đi');
  assert.deepEqual((await call('/cart',stranger.accessToken)).data.items,[]);
  await login(first,stranger);
  await first.getByRole('button',{name:/Giỏ hàng: 0 món/i}).waitFor();

  await db.query('UPDATE products SET price=38000 WHERE id=$1',[product.id]);
  const second=await device();
  await login(second,buyer);
  await second.getByRole('button',{name:/Giỏ hàng: 1 món/i}).click();
  const restored=second.getByRole('dialog',{name:/giỏ hàng của bạn/i});
  await restored.getByText(/đã đổi giá từ/).waitFor();
  await restored.getByText(/Ít đá, mang đi/).waitFor();
  assert.equal((await db.query('SELECT reserved FROM ingredients WHERE id=$1',[ing.id])).rows[0].reserved,'0.000');
  console.log('Account cart accepted in Chromium: guest merge, editing, logout, isolation, cross-device restore, price change, no stock hold.');
} finally {
  await browser?.close();
  await db.end();
}
