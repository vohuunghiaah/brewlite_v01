import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const api=new URL(process.env.API_URL), web=new URL(process.env.WEB_URL);
for (const url of [api,web]) assert.ok(['127.0.0.1','localhost'].includes(url.hostname));
for (const url of [web,new URL('/products',api)]) {
  const response=await fetch(url);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('x-powered-by'),null);
  assert.equal(response.headers.get('x-frame-options'),'DENY');
  assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  assert.equal(response.headers.get('referrer-policy'),'no-referrer');
  assert.match(response.headers.get('content-security-policy'),/frame-ancestors 'none'/);
}
const email=randomUUID()+'@example.invalid';
const password=randomUUID();
const call=(path,body,headers={})=>fetch(new URL(path,api),{
  method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),
});
const untrusted='https://untrusted.example.invalid';
const bad=await call('/auth/register',{email,password,role:'ADMIN'},{origin:untrusted});
assert.equal(bad.status,400);
assert.notEqual(bad.headers.get('access-control-allow-origin'),untrusted);
assert.ok(!(await bad.text()).includes(password));
const attempts=await Promise.all(Array.from({length:12},(_,i)=>call(i%2?'/AUTH/LOGIN/':'/auth/login',
  {email:i%2?' '+email.toUpperCase()+' ':email,password},{'x-forwarded-for':'192.0.2.'+(i+1)})));
assert.equal(attempts.filter(r=>r.status===401).length,10);
assert.equal(attempts.filter(r=>r.status===429).length,2);
for(const response of attempts) {
  const body=await response.text();
  assert.ok(!body.includes(email) && !body.includes(password));
  assert.match(response.headers.get('cache-control'),/no-store/);
  if(response.status===429) {
    const seconds=Number(response.headers.get('retry-after'));
    assert.ok(seconds>0 && seconds<=60);
  }
}
assert.equal((await call('/auth/login',{email:randomUUID()+'@example.invalid',password})).status,401);
assert.equal((await call('/auth/register',{email,password})).status,201);
assert.equal((await call('/auth/login',{email,password})).status,429);
const privateResponse=await fetch(new URL('/account/profile',api),{headers:{cookie:'access_token='+randomUUID()}});
assert.equal(privateResponse.status,401);
console.log('HTTP security verified: API/web headers, denied origin, DTO, bearer-only access, 10 concurrent login attempts admitted and 2 throttled.');
