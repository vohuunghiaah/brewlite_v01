import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { Client } from 'pg';
import { assertSafeEnvironment, getEffectiveDbConfig } from './env-safety.mjs';

const cfg=getEffectiveDbConfig();
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
for (const host of [cfg.host,new URL(cfg.apiUrl).hostname]) assert.ok(['localhost','127.0.0.1'].includes(host));
const db=new Client({host:cfg.host,port:Number(cfg.port),user:cfg.user,password:cfg.password,database:cfg.effectiveDbName});
const post=(path,body,token,key)=>fetch(cfg.apiUrl+path,{
  method:'POST',headers:{'Content-Type':'application/json',...(token&&{Authorization:'Bearer '+token}),...(key&&{'Idempotency-Key':key})},
  body:JSON.stringify(body),signal:AbortSignal.timeout(20000),
});
await db.connect();
try {
  const rows=async(sql,args)=>(await db.query(sql,args)).rows;
  assertSafeEnvironment(process.env,(await rows('SELECT current_database() AS name'))[0].name);
  const credentials={email:randomUUID()+'@example.invalid',password:randomUUID()};
  assert.equal((await post('/auth/register',credentials)).status,201);
  const {accessToken,user}=await (await post('/auth/login',credentials)).json();
  const [p]=await rows('INSERT INTO products(name,price) VALUES($1,30000) RETURNING id',[randomUUID()]);
  const [ing]=await rows("INSERT INTO ingredients(name,unit,on_hand) VALUES($1,'g',20) RETURNING id",[randomUUID()]);
  const [recipe]=await rows("INSERT INTO recipe_versions(product_id,size,version,author_id) VALUES($1,'SMALL',1,$2) RETURNING id",[p.id,user.id]);
  await rows('INSERT INTO recipe_items VALUES($1,$2,5)',[recipe.id,ing.id]);
  // Observe actual database waiters before releasing the row. No timing assumption about HTTP arrival order.
  async function waitForBlocked(n) {
    for(let i=0;i<150;i++) {
      await db.query('SELECT pg_stat_clear_snapshot()');
      const [state]=await rows(`WITH RECURSIVE blocked AS (
        SELECT pg_backend_pid() AS pid UNION
        SELECT a.pid FROM pg_stat_activity a JOIN blocked b ON b.pid=ANY(pg_blocking_pids(a.pid))
        WHERE a.datname=current_database()
      ) SELECT count(*)::int-1 AS waiting FROM blocked`);
      if(state.waiting>=n) return;
      await delay(20);
    }
    throw Error('Did not observe '+n+' waiting transactions');
  }
  for (const payFirst of [false,true]) {
    const response=await post('/orders',{customerName:'Race',customerPhone:'0000000',items:[{productId:p.id,quantity:1}]},accessToken,randomUUID());
    assert.equal(response.status,201);
    const {id}=await response.json();
    const pay=()=>post('/payments',{orderId:id,amount:30000,method:'MOMO',mockOutcome:'SUCCESS'},accessToken,randomUUID());
    const cancel=()=>post('/orders/'+id+'/cancel',{},accessToken);
    const requests=[];
    await db.query('BEGIN');
    try {
      await rows('SELECT id FROM orders WHERE id=$1 FOR UPDATE',[id]);
      requests.push((payFirst?pay:cancel)());
      await waitForBlocked(1);
      requests.push((payFirst?cancel:pay)());
      await waitForBlocked(2);
    } finally {
      await db.query('ROLLBACK');
    }
    const [first,second]=await Promise.all(requests);
    assert.equal(first.status,payFirst?201:200);
    assert.ok(payFirst?second.status===409:[400,409].includes(second.status),'Unexpected losing HTTP response '+second.status);
    const [result]=await rows(`SELECT o.status,r.state,i.on_hand,i.reserved,
      (SELECT count(*)::int FROM payments WHERE "orderId"=o.id AND status='SUCCESS') AS paid,
      (SELECT count(*)::int FROM ingredient_movements WHERE order_id=o.id) AS consumed
      FROM orders o JOIN order_ingredient_reservations r ON r.order_id=o.id JOIN ingredients i ON i.id=r.ingredient_id
      WHERE o.id=$1`,[id]);
    assert.deepEqual(result,payFirst
      ? {status:'PAID',state:'CONSUMED',on_hand:'15.000',reserved:'0.000',paid:1,consumed:1}
      : {status:'CANCELLED',state:'RELEASED',on_hand:'20.000',reserved:'0.000',paid:0,consumed:0});
    console.log('Payment/cancel race:',first.status,second.status,result.status,result.state,result.on_hand);
  }
} finally { await db.end(); }
