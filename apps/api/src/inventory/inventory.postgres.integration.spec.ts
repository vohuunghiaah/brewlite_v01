import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { InventoryController } from './inventory.controller';
import { AdminGuard } from '../auth/admin.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { migrations } from '../database';
import { RecipesService } from './recipes.service';
import { ProductSize } from '../orders/entities/order-item.entity';
import { InventoryService } from './inventory.service';
import type { RecordMovementDto } from './inventory.dto';

describe('ingredient ledger on PostgreSQL', () => {
  let db: DataSource;
  let stock: InventoryService;
  let actor: number;

  beforeAll(async () => {
    const database = process.env.POSTGRES_DB;
    if (!database?.startsWith('brewlite_v01_') || !database.endsWith('_test')) {
      throw new Error('Expected an isolated brewlite_v01_*_test database.');
    }
    db = await new DataSource({
      type: 'postgres', database, host: process.env.POSTGRES_HOST, port: Number(process.env.POSTGRES_PORT),
      username: process.env.POSTGRES_USER, password: process.env.POSTGRES_PASSWORD, migrations,
    }).initialize();
    await db.runMigrations();
    [ { id: actor } ] = await db.query(
      'INSERT INTO users(email,"passwordHash",role) VALUES ($1,$2,$3) RETURNING id',
      [`stock-${randomUUID()}@example.invalid`, 'test-only', 'ADMIN']);
    stock = new InventoryService(db);
  });

  afterAll(async () => { await db?.destroy(); });

  it('enforces staff/customer restrictions and validates stock input before posting', async () => {
    let role = 'CUSTOMER';
    const module = await Test.createTestingModule({
      controllers: [InventoryController], providers: [AdminGuard, {provide: InventoryService, useValue: stock}],
    }).overrideGuard(JwtAuthGuard).useValue({
      canActivate: (context: import('@nestjs/common').ExecutionContext) => {
        context.switchToHttp().getRequest().user = {id: actor, role};
        return true;
      },
    }).compile();
    const app: INestApplication = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({transform:true, whitelist:true, forbidNonWhitelisted:true}));
    await app.init();
    try {
      for (const denied of ['CUSTOMER','STAFF']) {
        role = denied;
        await request(app.getHttpServer()).get('/inventory/ingredients').expect(403);
        await request(app.getHttpServer()).post('/inventory/ingredients').send({}).expect(403);
      }
      role = 'ADMIN';
      await request(app.getHttpServer()).get('/inventory/ingredients').expect(200);
      await request(app.getHttpServer()).post('/inventory/ingredients').send({
        name:'Milk',unit:'L',lowStock:'0',on_hand:'999',
      }).expect(400);
    } finally { await app.close(); }
  });

  const receipt = (quantity = '0.200') => ({
    requestId: randomUUID(), kind: 'RECEIPT', unit: 'kg', quantity, receiptCost: '8000', reason: 'Nhập thử',
  } satisfies RecordMovementDto);
  const create = (unit: 'ml' | 'g' | 'piece' = 'g') => stock.create({
    name: `Kho ${randomUUID()}`, unit, lowStock: '0',
  }, actor);

  it('converts kilograms, records costs and makes retries atomic', async () => {
    const { id } = await create();
    const dto = receipt();
    const [a,b] = await Promise.all([stock.record(id, dto, actor), stock.record(id, dto, actor)]);
    expect(a.id).toBe(b.id);
    expect(a.balance).toBe('200.000');
    expect(a.unit_cost_after).toBe('40.000000');
    await expect(stock.record(id, {...dto, quantity:'1'}, actor)).rejects.toThrow('nội dung khác');
    expect(await stock.history(id)).toHaveLength(1);
  });
  it('serializes competing issues and leaves a single audit entry for the winner', async () => {
    const { id } = await create();
    await stock.record(id, receipt(), actor);
    const issue = (): RecordMovementDto => ({
      requestId: randomUUID(), kind:'ISSUE', quantity:'150', unit:'g', reason:'Xuất thử',
    });
    const results = await Promise.allSettled([stock.record(id,issue(),actor),stock.record(id,issue(),actor)]);
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect((await stock.history(id))[0].balance).toBe('50.000');
  });
  it('rejects incompatible units, fractional pieces and counts below reserved', async () => {
    const liquid = await create('ml');
    await expect(stock.record(liquid.id,receipt(),actor)).rejects.toThrow('không tương thích');
    const pieces = await create('piece');
    await expect(stock.record(pieces.id,{...receipt(), unit:'piece', quantity:'1.5'},actor)).rejects.toThrow('số nguyên');
    const { id } = await create();
    await stock.record(id, receipt(), actor);
    await db.query('UPDATE ingredients SET reserved=50 WHERE id=$1',[id]);
    const count: RecordMovementDto = {requestId:randomUUID(), kind:'COUNT',unit:'g',quantity:'40',reason:'Kiểm kê'};
    await expect(stock.record(id,count,actor)).rejects.toThrow('khả dụng');
    await expect(stock.update(id,{active:false},actor)).rejects.toThrow('giữ chỗ');
    expect(await stock.history(id)).toHaveLength(1);
  });

  it('computes capacity from the limiting ingredient, shares milk across products and retains old versions', async () => {
    const recipes = new RecipesService(db);
    const coffee = await create(), milk = await create(), sugar = await create();
    for (const [id, quantity] of [[coffee.id, '500'], [milk.id, '200'], [sugar.id, '150']] as const) {
      await stock.record(id, {...receipt(), unit:'g', quantity, receiptCost:quantity}, actor);
    }
    const [one,two] = await db.query("INSERT INTO products(name,price) VALUES($1,30000),($2,35000) RETURNING id", [
      randomUUID(),randomUUID(),
    ]);
    const size = ProductSize.SMALL;
    const formula = {productId:one.id,size,previousVersion:0,items:[
      {ingredientId:coffee.id,quantity:'20'},{ingredientId:milk.id,quantity:'20'},{ingredientId:sugar.id,quantity:'10'},
    ]};
    const first = await recipes.publish(formula,actor);
    await recipes.publish({productId:two.id,size,previousVersion:0,items:[{ingredientId:milk.id,quantity:'25'}]},actor);
    const line = {productId:one.id,size,quantity:1,toppings:[]};
    expect(await recipes.preview({items:[line]})).toMatchObject({complete:true,capacity:'10',cost:'50.00'});
    expect(await recipes.preview({items:[{...line,quantity:6},{...line,productId:two.id,quantity:4}]}))
      .toMatchObject({complete:true,capacity:'0'});
    expect(await recipes.preview({items:[{...line,size:ProductSize.LARGE}]})).toMatchObject({complete:false,capacity:'0',cost:null});
    await db.query('UPDATE ingredients SET reserved=60 WHERE id=$1',[milk.id]);
    expect((await recipes.preview({items:[line]})).capacity).toBe('7');
    const topping = 'Thạch đào';
    // A global topping recipe can already exist on repeated runs in the same test database.
    const prior = (await recipes.list()).find((r:{topping:string})=>r.topping===topping);
    await recipes.publish({topping,previousVersion:prior?.version ?? 0,
      items:[{ingredientId:milk.id, quantity:'15'}]},actor);
    const extra = await recipes.preview({items:[{...line,toppings:[topping]}]});
    expect(extra.capacity).toBe('4');
    expect(extra.ingredients.find((i:{ingredientId:number})=>i.ingredientId===milk.id).required).toBe('35.000');
    await expect(recipes.publish(formula,actor)).rejects.toThrow('thay đổi');
    const [order] = await db.query('INSERT INTO orders("customerName","customerPhone","totalAmount","userId") VALUES($1,$2,30000,$3) RETURNING id',
      ['Test','0000000000',actor]);
    const [item] = await db.query(`INSERT INTO order_items("orderId","productId","productName",size,quantity,"unitPrice",subtotal)
      VALUES($1,$2,'Test',$3,1,30000,30000) RETURNING id,recipe_snapshot`,[order.id,one.id,size]);
    expect(item.recipe_snapshot).toMatchObject({complete:true,components:[{recipeId:first.id,version:1}]});
    const next = await recipes.publish({...formula,previousVersion:1,items:[{ingredientId:milk.id,quantity:'35'}]},actor);
    expect(next.version).toBe(2);
    expect(await recipes.preview({items:[line]})).toMatchObject({capacity:'4',recipeIds:[next.id]});
    const original = (await recipes.list()).find((r:{id:number})=>r.id===first.id);
    expect(original.items).toHaveLength(3);
    const [historical] = await db.query('SELECT recipe_snapshot,"unitPrice" FROM order_items WHERE id=$1',[item.id]);
    expect(historical.recipe_snapshot).toEqual(item.recipe_snapshot);
    expect(historical.unitPrice).toBe('30000.00');

  });
});
