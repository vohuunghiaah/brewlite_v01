import assert from 'node:assert/strict';
let input='';
for await(const chunk of process.stdin) input+=chunk;
const cfg=JSON.parse(input);
const {name,services:s}=cfg;
assert.match(name,/^brewlite-v01-drill-[a-f0-9]{16}$/);
assert.deepEqual(Object.keys(s).sort(),['api','caddy','db','web']);
for(const [key,service] of Object.entries(s)) {
  assert.equal(service.container_name,name+'-'+key);
  if(key!=='caddy') assert.equal(service.ports?.length??0,0);
  assert.ok(!service.privileged && !service.network_mode);
}
assert.equal(s.caddy.ports.length,2);
assert.ok(s.caddy.ports.every(p=>p.host_ip==='127.0.0.1'));
for(const [key,volume] of Object.entries(cfg.volumes)) {
  assert.ok(!volume.external && volume.name===name+'_'+key);
}
assert.deepEqual(Object.keys(cfg.volumes).sort(),['caddy_config','caddy_data','postgres_data']);
for (const key of ['web','api']) assert.match(s[key].image,new RegExp('^'+name+'-'+key+':[a-f0-9]{40}$'));
assert.equal(s.api.environment.DATABASE_NAME,'brewlite_v01_release_test');
assert.equal(s.api.environment.DATABASE_HOST,'db');
assert.equal(s.api.environment.PAYMENT_PROVIDER,'disabled');
assert.equal(s.api.environment.NODE_ENV,'production');
assert.equal(s.db.environment.POSTGRES_DB,s.api.environment.DATABASE_NAME);
assert.ok(s.db.environment.POSTGRES_PASSWORD===s.api.environment.DATABASE_PASSWORD);
assert.ok(s.api.environment.JWT_SECRET.length>=32 && s.api.environment.JWT_SECRET!==s.api.environment.DATABASE_PASSWORD);
console.log('Staging model validated: isolated names, images, databases, internal services and loopback proxy.');
