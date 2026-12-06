import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { Client } from 'pg';
import { assertSafeEnvironment, getEffectiveDbConfig } from './env-safety.mjs';

const cfg=getEffectiveDbConfig();
const mail=new URL(process.env.TEST_MAIL_URL);
for (const url of [mail,new URL(cfg.apiUrl),new URL(cfg.webUrl)]) assert.ok(['localhost','127.0.0.1'].includes(url.hostname));
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
assert.ok(['localhost','127.0.0.1'].includes(cfg.host));
const db=new Client({host:cfg.host,port:Number(cfg.port),user:cfg.user,password:cfg.password,database:cfg.effectiveDbName});
await db.connect();
let browser;
try {
  const rows=async(sql,args)=>(await db.query(sql,args)).rows;
  assertSafeEnvironment(process.env,(await rows('SELECT current_database() AS name'))[0].name);
  const api=(method,path,token,body,key)=>fetch(cfg.apiUrl+path,{method,headers:{'Content-Type':'application/json',
    ...(token && {Authorization:'Bearer '+token}),...(key && {'Idempotency-Key':key})},body:JSON.stringify(body)});
  const createUser=async()=>{
    const credentials={email:'account-'+randomUUID()+'@example.invalid',password:randomUUID()};
    assert.equal((await api('POST','/auth/register',null,credentials)).status,201);
    const response=await api('POST','/auth/login',null,credentials);
    assert.equal(response.status,200);
    return {credentials,...await response.json()};
  };
  const buyer=await createUser(), other=await createUser();
  const origin=await (await api('GET','/account/profile',buyer.accessToken)).json();
  assert.equal(origin.revision,0);
  browser=await chromium.launch();
  const page=await browser.newPage();
  // Seed the browser session once. A password reset must be able to clear it.
  await page.goto(cfg.webUrl+'/menu');
  await page.evaluate(auth=>{
    localStorage.setItem('brewlite_access_token',auth.accessToken);
    localStorage.setItem('brewlite_user',JSON.stringify(auth.user));
  },{accessToken:buyer.accessToken,user:buyer.user});
  await page.goto(cfg.webUrl+'/menu#account'); await page.reload();
  await page.getByRole('button',{name:'Thông tin liên hệ'}).click();
  await page.getByLabel('Tên nhận đồ uống').fill('Khách thử nghiệm');
  await page.getByLabel('Số điện thoại liên hệ').fill('0900000000');
  await page.getByRole('button',{name:'Lưu hồ sơ'}).click();
  await page.getByText('Đã lưu hồ sơ.').waitFor();
  const profile=await (await api('GET','/account/profile',buyer.accessToken)).json();
  assert.equal(profile.name,'Khách thử nghiệm'); assert.equal(profile.revision,1);
  assert.equal((await api('PUT','/account/profile',buyer.accessToken,{revision:0,name:'Cũ',phone:''})).status,409);
  assert.equal((await (await api('GET','/account/profile',other.accessToken)).json()).name,'');

  const [ing]=await rows("INSERT INTO ingredients(name,unit,on_hand) VALUES($1,'g',20) RETURNING id",[randomUUID()]);
  const [p]=await rows('INSERT INTO products(name,price) VALUES($1,30000) RETURNING id',['Customer '+randomUUID()]);
  const [recipe]=await rows("INSERT INTO recipe_versions(product_id,size,version,author_id) VALUES($1,'SMALL',1,$2) RETURNING id",[p.id,buyer.user.id]);
  await rows('INSERT INTO recipe_items VALUES($1,$2,5)',[recipe.id,ing.id]);
  const order=async()=>{
    const res=await api('POST','/orders',buyer.accessToken,{customerName:'Customer',customerPhone:'000000',checkoutSessionId:randomUUID(),items:[{productId:p.id,quantity:1}]},randomUUID());
    assert.equal(res.status,201);
    return res.json();
  };
  const unpaid=await order(); const cancel='/orders/'+unpaid.id+'/cancel';
  assert.equal((await api('POST',cancel,other.accessToken,{})).status,404);
  await page.goto(cfg.webUrl+'/menu#orders'); await page.reload();
  const card=page.getByRole('article',{name:'#BL-'+String(unpaid.id).padStart(4,'0'),exact:true});
  await card.getByRole('button',{name:'Hủy đơn',exact:true}).click();
  await card.getByRole('button',{name:'Giữ đơn'}).click();
  assert.equal((await rows('SELECT reserved FROM ingredients WHERE id=$1',[ing.id]))[0].reserved,'5.000');
  await card.getByRole('button',{name:'Hủy đơn',exact:true}).click();
  const committed=page.waitForResponse(res=>new URL(res.url()).pathname===cancel&&res.request().method()==='POST');
  await card.getByRole('button',{name:'Xác nhận hủy'}).click();
  assert.equal((await committed).status(),200);
  assert.deepEqual(await (await api('POST',cancel,buyer.accessToken,{})).json(),{status:'CANCELLED'});
  assert.deepEqual(await rows('SELECT on_hand,reserved FROM ingredients WHERE id=$1',[ing.id]),[{on_hand:'20.000',reserved:'0.000'}]);
  assert.equal((await rows('SELECT actor_id FROM customer_order_cancellations WHERE order_id=$1',[unpaid.id]))[0].actor_id,buyer.user.id);
  const charging=await order();
  const payment=await api('POST','/payments',buyer.accessToken,{orderId:charging.id,amount:30000,method:'MOMO',mockOutcome:'PENDING'},randomUUID());
  assert.equal(payment.status,201);
  assert.equal((await api('POST','/orders/'+charging.id+'/cancel',buyer.accessToken,{})).status,409);

  await page.goto(cfg.webUrl+'/password');
  await page.getByLabel('Email đăng ký').fill(buyer.credentials.email);
  await page.getByRole('button',{name:'Gửi liên kết khôi phục'}).click();
  await page.getByText(/Nếu email khớp/).waitFor();
  assert.equal((await api('POST','/auth/forgot-password',null,{email:'unknown-'+randomUUID()+'@example.invalid'})).status,202);
  assert.equal((await api('POST','/auth/forgot-password',null,{email:buyer.credentials.email})).status,202);
  assert.equal((await rows('SELECT count(*)::int AS n FROM password_reset_requests WHERE user_id=$1',[buyer.user.id]))[0].n,1);
  async function recoveryLink(email) {
    for (let n=0;n<80;n++) {
      const res=await fetch(new URL('/api/v1/search?query='+encodeURIComponent('to:'+email),mail));
      assert.equal(res.status,200);
      const inbox=await res.json();
      const match=inbox.messages.find(item=>item.To?.some(recipient=>recipient.Address===email));
      if (match) {
        const message=await (await fetch(new URL('/api/v1/message/'+match.ID,mail))).json();
        const link=message.Text.match(/https?:\/\/[^\s]+\/password#[^\s]+/)?.[0];
        assert.ok(link,'Missing recovery link');
        assert.equal(new URL(link).origin,new URL(cfg.webUrl).origin);
        return link;
      }
      await delay(250);
    }
    throw Error('Expected a recovery email in the isolated local mailbox');
  }
  const link=await recoveryLink(buyer.credentials.email);
  const newPassword=randomUUID();
  await page.goto(link);
  await page.getByLabel('Mật khẩu mới',{exact:true}).fill(newPassword);
  await page.getByLabel('Nhập lại mật khẩu mới').fill(newPassword);
  await page.getByRole('button',{name:'Lưu mật khẩu mới'}).click();
  await page.getByText(/Mật khẩu đã đổi/).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('brewlite_access_token')),null);
  assert.equal((await api('GET','/auth/me',buyer.accessToken)).status,401);
  assert.equal((await api('GET','/auth/me',other.accessToken)).status,200);
  assert.equal((await api('POST','/auth/login',null,buyer.credentials)).status,401);
  assert.equal((await api('POST','/auth/login',null,{...buyer.credentials,password:newPassword})).status,200);
  assert.equal((await api('POST','/auth/reset-password',null,{token:new URL(link).hash.slice(1),password:randomUUID()})).status,400);
  const recover=async(account)=>{
    assert.equal((await api('POST','/auth/forgot-password',null,{email:account.credentials.email})).status,202);
    return new URL(await recoveryLink(account.credentials.email)).hash.slice(1);
  };
  const expiredToken=await recover(other);
  await rows("UPDATE password_reset_requests SET expires_at=clock_timestamp()-interval '1 second' WHERE user_id=$1",[other.user.id]);
  assert.equal((await api('POST','/auth/reset-password',null,{token:expiredToken,password:randomUUID()})).status,400);
  assert.equal((await api('GET','/auth/me',other.accessToken)).status,200);
  const racing=await createUser(), raceToken=await recover(racing);
  const results=await Promise.all([randomUUID(),randomUUID()].map(password=>api('POST','/auth/reset-password',null,{token:raceToken,password})));
  assert.deepEqual(results.map(res=>res.status).sort(),[204,400]);
  console.log('Customer account passed: profile revision, owner-only cancellation, stock release, payment-in-progress guard, local SMTP reset, single use and session revocation.');
} finally { await browser?.close(); await db.end(); }
