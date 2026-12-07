const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {DataSource} = require('typeorm');
const {databaseOptions,migrations} = require('../dist/database');

async function verify() {
  const config=databaseOptions();
  assert.match(config.database,/^brewlite_v01_.*_test$/);
  assert.ok(['db','localhost','127.0.0.1'].includes(config.host));
  const target='brewlite_v01_upgrade_'+randomUUID().replaceAll('-','')+'_test';
  const control=await new DataSource({...config,migrations:[]}).initialize();
  try { await control.query('CREATE DATABASE "'+target+'" TEMPLATE template0'); } finally {await control.destroy();}
  async function connect(versions) {return new DataSource({...config,database:target,migrations:versions}).initialize();}
  const legacy=await connect(migrations.slice(0,4));
  try {
    await legacy.runMigrations();
    await legacy.query("INSERT INTO products(name,price,stock) VALUES('Espresso',30000,17)");
    await legacy.query(`INSERT INTO orders("customerName","customerPhone","totalAmount",status) VALUES('Historical fixture','0900000000',60000,'COMPLETED')`);
    await legacy.query(`INSERT INTO order_items("orderId","productId","productName","unitPrice",quantity,subtotal) VALUES(1,1,'Espresso',30000,2,60000)`);
  } finally {await legacy.destroy();}
  const upgraded=await connect(migrations);
  try {
    const applied=await upgraded.runMigrations();
    assert.equal(applied.length,migrations.length-4);
    assert.deepEqual(await upgraded.runMigrations(),[]);
    const [summary]=await upgraded.query(`SELECT o.status,o."totalAmount",i."unitPrice",i.subtotal,i.quantity,p.stock,
      o.ingredient_checkout,p.category_id IS NOT NULL AS assigned FROM orders o JOIN order_items i ON i."orderId"=o.id
      JOIN products p ON p.id=i."productId" WHERE o.id=1`);
    assert.deepEqual(summary,{status:'COMPLETED',totalAmount:'60000.00',unitPrice:'30000.00',subtotal:'60000.00',quantity:2,stock:17,ingredient_checkout:false,assigned:true});
    assert.equal((await upgraded.query('SELECT * FROM product_recipe_capacity')).length,0);
    assert.equal((await upgraded.query('SELECT * FROM order_ingredient_reservations')).length,0);
    assert.equal((await upgraded.query('SELECT * FROM ingredients')).length,0);
    console.log('Upgrade verified: four legacy migrations to',migrations.length,'; completed 60,000 order and legacy stock 17 preserved; opening recipe capacity zero.');
  } finally {await upgraded.destroy();}
}
verify().catch(error=>{console.error(error.message);process.exitCode=1;});
