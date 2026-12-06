import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Client} from 'pg';
import {chromium} from 'playwright';
import {assertSafeEnvironment,getEffectiveDbConfig} from './env-safety.mjs';

const cfg=getEffectiveDbConfig();
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
for(const host of [cfg.host,new URL(cfg.apiUrl).hostname,new URL(cfg.webUrl).hostname]) assert.ok(['127.0.0.1','localhost'].includes(host));
const db=new Client({host:cfg.host,port:Number(cfg.port),database:cfg.effectiveDbName,user:cfg.user,password:cfg.password});
await db.connect();
let browser;
try {
  const sql=async(query,args)=>(await db.query(query,args)).rows;
  assertSafeEnvironment(process.env,(await sql('SELECT current_database() AS name'))[0].name);
  const call=(method,path,user,body)=>fetch(cfg.apiUrl+path,{method,headers:{'Content-Type':'application/json',...(user && {Authorization:'Bearer '+user.accessToken})},body:JSON.stringify(body)});
  async function account() {
    const credentials={email:'directory-'+randomUUID()+'@example.invalid',password:randomUUID()};
    assert.equal((await call('POST','/auth/register',null,credentials)).status,201);
    return (await call('POST','/auth/login',null,credentials)).json();
  }
  const admin=await account(),target=await account(),staff=await account();
  const path='/store/accounts',id=target.user.id;
  await sql("UPDATE users SET role='ADMIN' WHERE id=$1",[admin.user.id]);
  await sql("UPDATE users SET role='STAFF' WHERE id=$1",[staff.user.id]);
  assert.equal((await call('GET',path,null)).status,401);
  assert.equal((await call('GET',path,staff)).status,403);
  assert.equal((await call('GET',path+'/'+id,target)).status,403);
  const empty=await (await call('GET',path+'?q=%25',admin)).json();
  assert.deepEqual(empty.accounts,[]);
  const email=target.user.email;
  const prefix='page-'+randomUUID()+'-';
  await sql(`INSERT INTO users(email,"passwordHash") SELECT $1||i||'@example.invalid','fixture-only'
    FROM generate_series(1,26) i`,[prefix]);
  const result=async suffix=>(await call('GET',path+'?q='+prefix+suffix,admin)).json();
  const first=await result('&role=CUSTOMER'),second=await result('&role=CUSTOMER&after='+first.next);
  assert.equal(first.accounts.length,25);assert.equal(second.accounts.length,1);assert.equal(second.next,null);
  assert.equal(new Set([...first.accounts,...second.accounts].map(a=>a.id)).size,26);
  const initial=await (await call('GET',path+'/'+id,admin)).json();
  assert.deepEqual(Object.keys(initial.account).sort(),['createdAt','email','id','name','phone','revision','role'].sort());
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:900,height:900}});
  await page.addInitScript(auth=>{
    localStorage.setItem('brewlite_access_token',auth.accessToken);
    localStorage.setItem('brewlite_user',JSON.stringify({...auth.user,role:'ADMIN'}));
  },admin);
  await page.goto(cfg.webUrl+'/store');
  await page.getByText('Nhân viên và khách hàng',{exact:true}).click();
  await page.getByLabel('Tên hoặc email').fill(email);
  await page.getByLabel('Lọc theo vai trò').selectOption('CUSTOMER');
  await page.getByRole('button',{name:'Tìm tài khoản'}).click();
  await page.getByRole('button',{name:new RegExp(email.replaceAll('.','\\.'))}).click();
  const details=page.getByRole('region',{name:'Chi tiết tài khoản'});
  await details.getByLabel('Tên liên hệ').fill('Đặng Thảo');
  await details.getByLabel('Điện thoại liên hệ').fill('0900000123');
  await details.getByRole('button',{name:'Lưu hồ sơ tài khoản'}).click();
  await page.getByText('Đã lưu hồ sơ.',{exact:true}).waitFor();
  const own=await (await call('GET','/account/profile',target)).json();
  assert.equal(own.name,'Đặng Thảo');assert.equal(own.phone,'0900000123');
  assert.equal((await call('PUT',path+'/'+id+'/profile',admin,{name:'Old',phone:'',revision:initial.account.revision})).status,409);
  await details.getByLabel('Vai trò tài khoản').selectOption('STAFF');
  await details.getByRole('button',{name:'Đổi vai trò',exact:true}).click();
  await details.getByRole('button',{name:'Xác nhận đổi quyền'}).click();
  await page.getByText('Đã lưu vai trò.',{exact:true}).waitFor();
  assert.equal((await call('GET','/store/queue',target)).status,200);
  assert.equal((await call('POST',path+'/role',admin,{email,role:'ADMIN',expectedRole:'CUSTOMER'})).status,409);
  const updated=await (await call('GET',path+'/'+id,admin)).json();
  assert.deepEqual(updated.history.map(row=>row.kind),['ROLE','PROFILE']);
  assert.ok(updated.history.every(row=>row.actor_id===admin.user.id));
  const found=await (await call('GET',path+'?role=STAFF&q='+encodeURIComponent('ĐẶNG THẢO'),admin)).json();
  assert.ok(found.accounts.some(a=>a.id===id));assert.ok(found.accounts.every(a=>a.role==='STAFF'));
  const shortcuts=page.getByRole('navigation',{name:'Lối tắt quản trị'});
  await shortcuts.getByRole('link',{name:'Doanh thu và ưu đãi'}).click();
  assert.equal(new URL(page.url()).hash,'#sales');
  await shortcuts.getByRole('link',{name:'Kho và công thức'}).click();
  await page.getByRole('heading',{name:'Kho nguyên liệu',exact:true}).waitFor();
  assert.equal(new URL(page.url()).hash,'#inventory');
  console.log('Directory PASS: restricted search, 25+1 disjoint pages, contact update visible to owner, live role change, conflicts and actor history.');
} finally {await browser?.close();await db.end();}
