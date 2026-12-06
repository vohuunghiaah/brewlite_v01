import assert from 'node:assert/strict';
import {Client} from 'pg';
import {getEffectiveDbConfig,assertSafeEnvironment} from './env-safety.mjs';

const cfg=getEffectiveDbConfig();
assert.match(cfg.effectiveDbName,/^brewlite_v01_.*_test$/);
assert.ok(['127.0.0.1','localhost'].includes(cfg.host));
const db=new Client({host:cfg.host,port:Number(cfg.port),user:cfg.user,password:cfg.password,database:cfg.effectiveDbName});
await db.connect();
try {
  const rows=async(q,args)=>(await db.query(q,args)).rows;
  assertSafeEnvironment(process.env,(await rows('SELECT current_database() db'))[0].db);
  const [counts]=await rows(`SELECT (SELECT count(*) FROM pg_tables WHERE schemaname='public') AS tables,
    count(*) FILTER(WHERE contype='p') AS primary_keys,count(*) FILTER(WHERE NOT convalidated) AS unvalidated
    FROM pg_constraint WHERE connamespace='public'::regnamespace`);
  assert.equal(counts.tables,counts.primary_keys);assert.equal(Number(counts.unvalidated),0);
  await db.query('BEGIN');
  try {
    const [p]=await rows("INSERT INTO products(name,price) VALUES('Fixture',30000) RETURNING id");
    const [o]=await rows(`INSERT INTO orders("customerName","customerPhone","totalAmount") VALUES('Fixture','0900000000',30000) RETURNING id`);
    const [i]=await rows(`INSERT INTO order_items("productName",quantity,"unitPrice",subtotal,"orderId","productId") VALUES('Fixture',1,30000,30000,$1,$2) RETURNING id`,[o.id,p.id]);
    const [pay]=await rows('SELECT id FROM payments ORDER BY id LIMIT 1');
    assert.ok(pay,'Run on an acceptance fixture with a recorded payment.');
    const cases=[
      ['UPDATE products SET price=-1 WHERE id=$1',p.id,'23514'],
      ["UPDATE products SET price='NaN' WHERE id=$1",p.id,'23514'],
      ['UPDATE products SET stock=-1 WHERE id=$1',p.id,'23514'],
      ['UPDATE products SET version=0 WHERE id=$1',p.id,'23514'],
      ['UPDATE products SET category_id=-123 WHERE id=$1',p.id,'23503'],
      ['UPDATE orders SET refunded_amount=31000 WHERE id=$1',o.id,'23514'],
      ["UPDATE orders SET status='UNKNOWN' WHERE id=$1",o.id,'23514'],
      ['UPDATE order_items SET quantity=0 WHERE id=$1',i.id,'23514'],
      ['UPDATE order_items SET subtotal=29999 WHERE id=$1',i.id,'23514'],
      ['UPDATE order_items SET "orderId"=NULL WHERE id=$1',i.id,'23514'],
      ["UPDATE order_items SET toppings='{}' WHERE id=$1",i.id,'23514'],
      ["UPDATE order_items SET size='XL' WHERE id=$1",i.id,'23514'],
      ["UPDATE payments SET amount=-1 WHERE id=$1",pay.id,'23514'],
      ["UPDATE payments SET method='UNKNOWN' WHERE id=$1",pay.id,'23514'],
      ["UPDATE payments SET status='UNKNOWN' WHERE id=$1",pay.id,'23514'],
    ];
    for(const [query,id,code] of cases) {
      await db.query('SAVEPOINT invalid_write');
      await assert.rejects(db.query(query,[id]),{code});
      await db.query('ROLLBACK TO SAVEPOINT invalid_write');
      await db.query('RELEASE SAVEPOINT invalid_write');
    }
    assert.equal(Number((await rows('SELECT subtotal FROM order_items WHERE id=$1',[i.id]))[0].subtotal),30000);
    console.log('Integrity verified:',counts.primary_keys,'primary keys,',cases.length,'rejected invalid writes; valid order line preserved.');
  } finally {await db.query('ROLLBACK');}
} finally {await db.end();}
