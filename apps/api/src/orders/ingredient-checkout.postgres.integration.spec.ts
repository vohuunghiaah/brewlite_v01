import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { migrations } from '../database';
import { Product } from '../products/entities/product.entity';
import { User } from '../users/entities/user.entity';
import { Order } from './entities/order.entity';
import { OrderItem, ProductSize } from './entities/order-item.entity';
import { Payment, PaymentMethod } from '../payments/entities/payment.entity';
import { PaymentsService } from '../payments/payments.service';
import { MockPaymentGateway } from '../payments/mock-payment-gateway.service';
import { OrdersService } from './orders.service';
import { RecipesService } from '../inventory/recipes.service';
import { CartService } from '../cart/cart.service';
import { OrderExpiryWorker } from './order-expiry.worker';

describe('ingredient-backed checkout on PostgreSQL', () => {
  let db: DataSource;
  let orders: OrdersService;
  let recipes: RecipesService;
  let actor: number, buyer: number, otherBuyer: number;
  beforeAll(async () => {
    const database = process.env.POSTGRES_DB;
    if (!database?.startsWith('brewlite_v01_') || !database.endsWith('_test')) throw Error('Expected isolated test database');
    db = await new DataSource({type:'postgres', host:process.env.POSTGRES_HOST, port:Number(process.env.POSTGRES_PORT),
      database, username:process.env.POSTGRES_USER, password:process.env.POSTGRES_PASSWORD,
      entities:[Product,User,Order,OrderItem,Payment], migrations}).initialize();
    await db.runMigrations();
    const users = await db.query(`INSERT INTO users(email,"passwordHash",role)
      SELECT gen_random_uuid()::text || '@example.invalid','fixture',role FROM unnest(ARRAY['ADMIN','CUSTOMER','CUSTOMER']) role RETURNING id`);
    [actor,buyer,otherBuyer] = users.map((u:{id:number}) => u.id);
    orders = new OrdersService(db.getRepository(Order),db.getRepository(Product),db);
    recipes = new RecipesService(db);
  });
  afterAll(async () => { await db?.destroy(); });

  async function product(): Promise<number> {
    const [row] = await db.query('INSERT INTO products(name,price,stock) VALUES($1,30000,999) RETURNING id',[randomUUID()]);
    return row.id;
  }
  async function ingredient(amount:number): Promise<number> {
    const [row] = await db.query("INSERT INTO ingredients(name,unit,on_hand) VALUES($1,'g',$2) RETURNING id",[randomUUID(),amount]);
    return row.id;
  }
  const publish = (productId:number, items:{ingredientId:number,quantity:string}[],previousVersion=0) =>
    recipes.publish({productId,size:ProductSize.SMALL,previousVersion,items},actor);
  const line = (productId:number) => ({productId,size:ProductSize.SMALL,toppings:[],quantity:1});
  const buy = (items:ReturnType<typeof line>[], user=buyer) =>
    orders.create({customerName:'Reservation test',customerPhone:'0000000000',items}, user);
  const balance = (id:number) => db.query('SELECT on_hand,reserved FROM ingredients WHERE id=$1',[id]);

  it('keeps legacy cup counts off sale until the exact recipe and its opening stock exist', async () => {
    const id = await product(), milk = await ingredient(0);
    await expect(buy([line(id)])).rejects.toThrow('tồn kho');
    await publish(id,[{ingredientId:milk,quantity:'5'}]);
    await expect(buy([line(id)])).rejects.toThrow('tồn kho');
    await db.query('UPDATE ingredients SET on_hand=5 WHERE id=$1',[milk]);
    await expect(buy([{...line(id),size:ProductSize.LARGE}])).rejects.toThrow('công thức');
    expect(await balance(milk)).toEqual([{on_hand:'5.000',reserved:'0.000'}]);
  });

  it('quotes only the additional portions available after the whole cart, without exposing costs', async () => {
    const one = await product(), two = await product(), milk = await ingredient(20);
    await publish(one,[{ingredientId:milk,quantity:'4'}]);
    await publish(two,[{ingredientId:milk,quantity:'5'}]);
    expect(await recipes.availability({selection:line(one),cart:[{...line(two),quantity:2}]})).toEqual({capacity:2});
    expect(await recipes.availability({selection:{...line(one),size:ProductSize.LARGE},cart:[]})).toEqual({capacity:0});
  });

  it('refunds a late gateway success once even when its expiry worker was offline', async () => {
    const id = await product(), milk = await ingredient(10);
    await publish(id,[{ingredientId:milk,quantity:'4'}]);
    const order = await buy([line(id)]);
    const gateway = new MockPaymentGateway(db);
    const payments = new PaymentsService(db.getRepository(Payment),db.getRepository(Order),db.getRepository(Product),db,gateway);
    const key = randomUUID();
    const dto = {orderId:order.id,amount:30000,method:PaymentMethod.MOMO,idempotencyKey:key,mockOutcome:'PENDING' as const};
    await expect(payments.processPayment({...dto,amount:29999.99},buyer)).rejects.toThrow('không khớp');
    const attempt = await payments.processPayment(dto,buyer);
    await db.query("UPDATE orders SET expires_at=clock_timestamp()-interval '1 second' WHERE id=$1",[order.id]);
    await gateway.setTransactionStatus(attempt.payment.merchantReference!, 'SUCCESS');
    await expect(payments.reconcilePayment(key,buyer)).rejects.toThrow();
    expect((await payments.reconcilePayment(key,buyer)).status).toBe('REFUNDED');
    expect(await db.query('SELECT status FROM orders WHERE id=$1',[order.id])).toEqual([{status:'EXPIRED'}]);
    expect(await balance(milk)).toEqual([{on_hand:'10.000',reserved:'0.000'}]);
    expect(await db.query('SELECT id FROM ingredient_movements WHERE order_id=$1',[order.id])).toEqual([]);
  });

  it('rolls back the entire order when the combined cart exceeds a shared ingredient', async () => {
    const first = await product(), second = await product(), sugar = await ingredient(50), milk = await ingredient(10);
    await publish(first,[{ingredientId:sugar,quantity:'5'},{ingredientId:milk,quantity:'6'}]);
    await publish(second,[{ingredientId:milk,quantity:'6'}]);
    await expect(buy([line(first),line(second)])).rejects.toThrow('toàn bộ giỏ');
    expect(await balance(sugar)).toEqual([{on_hand:'50.000',reserved:'0.000'}]);
    expect(await db.query('SELECT id FROM order_items WHERE "productId" = ANY($1::int[])',[[first,second]])).toEqual([]);
  });

  it('settles only purchased units and preserves later additions across devices', async () => {
    const one = await product(), two = await product(), milk = await ingredient(100);
    for (const id of [one,two]) await publish(id,[{ingredientId:milk,quantity:'5'}]);
    const carts = new CartService(db,recipes);
    const a = {...line(one),note:'ít đá',quantity:2}, b = {...line(two),note:''};
    const initial = await carts.get(buyer);
    const saved = await carts.replace(buyer,{revision:initial.revision,requestId:randomUUID(),items:[a]});
    const buyCart = (revision:number) => orders.create({cartRevision:revision,customerName:'Cart buyer',customerPhone:'000',items:[a]},buyer);
    await expect(buyCart(saved.revision-1)).rejects.toThrow('đã thay đổi');
    const order = await buyCart(saved.revision);
    await carts.replace(buyer,{revision:saved.revision,requestId:randomUUID(),items:[{...a,quantity:3},b]});
    await db.query("UPDATE orders SET status='PAID' WHERE id=$1",[order.id]);
    await db.query("UPDATE orders SET status='PAID' WHERE id=$1",[order.id]);
    const result = await carts.get(buyer);
    expect(result.items.map(item=>[item.productId,item.quantity])).toEqual([[one,1],[two,1]]);
    expect(await balance(milk)).toEqual([{on_hand:'90.000',reserved:'0.000'}]);
  });

  it('serializes two buyers competing for shared stock and consumes the original recipe exactly once', async () => {
    const one = await product(), two = await product(), milk = await ingredient(20);
    for (const id of [one,two]) await publish(id,[{ingredientId:milk,quantity:'20'}]);
    const race = await Promise.allSettled([buy([line(one)]),buy([line(two)],otherBuyer)]);
    expect(race.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    const winner = race.find(result => result.status === 'fulfilled')!;
    if (winner.status !== 'fulfilled') throw Error('Missing winner');
    const order = winner.value;
    expect(order.expiresAt).toBeInstanceOf(Date);
    const [ttl] = await db.query(`SELECT extract(epoch FROM (expires_at-("createdAt" AT TIME ZONE 'UTC')))::int AS seconds FROM orders WHERE id=$1`,[order.id]);
    expect(ttl.seconds).toBe(600);
    expect(await balance(milk)).toEqual([{on_hand:'20.000',reserved:'20.000'}]);
    await publish(order.items[0].product.id,[{ingredientId:milk,quantity:'1'}],1);
    for (let i=0;i<2;i++) await db.query("UPDATE orders SET status='PAID' WHERE id=$1",[order.id]);
    expect(await balance(milk)).toEqual([{on_hand:'0.000',reserved:'0.000'}]);
    expect(await db.query('SELECT delta FROM ingredient_movements WHERE order_id=$1',[order.id])).toEqual([{delta:'-20.000'}]);
  });

  it('rolls back invalid transitions and preserves the fulfilment timeline after payment', async () => {
    const id = await product(), milk = await ingredient(10);
    await publish(id,[{ingredientId:milk,quantity:'4'}]);
    const order = await buy([line(id)]);
    const transition = (status:string) => db.query('UPDATE orders SET status=$1 WHERE id=$2',[status,order.id]);
    for (const status of ['READY','EXPIRED']) {
      await expect(transition(status)).rejects.toMatchObject({driverError:{code:'BL004'}});
    }
    expect(await balance(milk)).toEqual([{on_hand:'10.000',reserved:'4.000'}]);
    for (const status of ['PAYMENT_FAILED','PAID','PREPARING','READY','COMPLETED','COMPLETED']) await transition(status);
    await expect(transition('CANCELLED')).rejects.toMatchObject({driverError:{code:'BL004'}});
    expect(await balance(milk)).toEqual([{on_hand:'6.000',reserved:'0.000'}]);
    const events = await db.query('SELECT status FROM order_status_history WHERE order_id=$1 ORDER BY id',[order.id]);
    expect(events.map((event:{status:string}) => event.status)).toEqual(['PENDING','PAYMENT_FAILED','PAID','PREPARING','READY','COMPLETED']);
  });

  it('arbitrates a payment holding the row lock when the expiry worker scans the same order', async () => {
    const id = await product(), milk = await ingredient(20);
    await publish(id,[{ingredientId:milk,quantity:'6'}]);
    const order = await buy([line(id)]);
    // Make the committed deadline overdue so the expiry worker will encounter this row.
    await db.query("UPDATE orders SET expires_at=clock_timestamp()-interval '1 second' WHERE id=$1",[order.id]);
    const payment = db.createQueryRunner();
    await payment.connect();
    await payment.startTransaction();
    try {
      // Inside the payment transaction, place the database clock one second before the deadline.
      await payment.query("UPDATE orders SET expires_at=clock_timestamp()+interval '1 second' WHERE id=$1",[order.id]);
      await payment.query("UPDATE orders SET status='PAID' WHERE id=$1",[order.id]);
      await new OrderExpiryWorker(db).expireBatch();
      await payment.commitTransaction();
    } finally {
      if (payment.isTransactionActive) await payment.rollbackTransaction();
      await payment.release();
    }
    await new OrderExpiryWorker(db).expireBatch();
    expect(await balance(milk)).toEqual([{on_hand:'14.000',reserved:'0.000'}]);
    expect(await db.query('SELECT state FROM order_ingredient_reservations WHERE order_id=$1',[order.id])).toEqual([{state:'CONSUMED'}]);
    expect(await db.query('SELECT reason FROM order_status_history WHERE order_id=$1 ORDER BY id',[order.id]))
      .toEqual([{reason:'ORDER_PLACED'},{reason:'PAYMENT_CAPTURED'}]);
  });

  it('releases overdue holds once across concurrent workers, including after downtime, and rejects late settlement', async () => {
    const id = await product(), milk = await ingredient(30);
    await publish(id,[{ingredientId:milk,quantity:'10'}]);
    const order = await buy([line(id)]);
    const workers = [new OrderExpiryWorker(db),new OrderExpiryWorker(db)];
    // Position the persisted deadline on either side of database time; no wall-clock sleep.
    await db.query("UPDATE orders SET expires_at=clock_timestamp()+interval '1 minute' WHERE id=$1",[order.id]);
    await workers[0].expireBatch();
    expect(await balance(milk)).toEqual([{on_hand:'30.000',reserved:'10.000'}]);
    await db.query("UPDATE orders SET expires_at=clock_timestamp()-interval '1 second' WHERE id=$1",[order.id]);
    await expect(db.query("UPDATE orders SET status='PAID' WHERE id=$1",[order.id])).rejects.toMatchObject({driverError:{code:'BL003'}});
    await Promise.all(workers.map(worker => worker.expireBatch()));
    await workers[0].expireBatch();
    expect(await balance(milk)).toEqual([{on_hand:'30.000',reserved:'0.000'}]);
    expect(await db.query('SELECT status FROM orders WHERE id=$1',[order.id])).toEqual([{status:'EXPIRED'}]);
    expect(await db.query('SELECT state FROM order_ingredient_reservations WHERE order_id=$1',[order.id])).toEqual([{state:'RELEASED'}]);
    expect(await db.query('SELECT id FROM ingredient_movements WHERE order_id=$1',[order.id])).toEqual([]);
  });
});
