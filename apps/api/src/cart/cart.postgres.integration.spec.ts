import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { migrations } from '../database';
import { RecipesService } from '../inventory/recipes.service';
import { ProductSize } from '../orders/entities/order-item.entity';
import { CartService } from './cart.service';

describe('account carts on PostgreSQL', () => {
  let db: DataSource, carts: CartService, recipes: RecipesService;
  let buyer: number, other: number, product: number, ingredient: number;
  beforeAll(async () => {
    const database = process.env.POSTGRES_DB;
    if (!database?.startsWith('brewlite_v01_') || !database.endsWith('_test')) throw Error('Expected test database');
    db = await new DataSource({type:'postgres',host:process.env.POSTGRES_HOST,port:Number(process.env.POSTGRES_PORT),
      username:process.env.POSTGRES_USER,password:process.env.POSTGRES_PASSWORD,database,migrations}).initialize();
    await db.runMigrations();
    recipes = new RecipesService(db);
    carts = new CartService(db,recipes);
  });
  afterAll(async () => { await db?.destroy(); });
  beforeEach(async () => {
    const users = await db.query(`INSERT INTO users(email,"passwordHash")
      SELECT gen_random_uuid()::text||'@example.invalid','test' FROM generate_series(1,2) RETURNING id`);
    [buyer,other] = users.map((u:{id:number})=>u.id);
    [{id:product}] = await db.query('INSERT INTO products(name,price) VALUES($1,35000) RETURNING id',[randomUUID()]);
    [{id:ingredient}] = await db.query("INSERT INTO ingredients(name,unit,on_hand) VALUES($1,'g',100) RETURNING id",[randomUUID()]);
    await recipes.publish({productId:product,size:ProductSize.SMALL,previousVersion:0,items:[{ingredientId:ingredient,quantity:'10'}]},buyer);
  });
  const line = () => ({productId:product,size:ProductSize.SMALL,toppings:[],quantity:2,note:'ít đá'});

  it('restores exact account lines on another device, rechecks price/recipe and never holds inventory',async () => {
    const saved = await carts.replace(buyer,{revision:0,requestId:randomUUID(),items:[line()]});
    expect(saved).toMatchObject({revision:1,warnings:[],items:[{subtotal:70000,note:'ít đá'}]});
    const anotherDevice = new CartService(db,recipes);
    expect(await anotherDevice.get(buyer)).toEqual(saved);
    expect(await carts.get(other)).toEqual({revision:0,items:[],warnings:[]});
    await db.query('UPDATE products SET price=41000 WHERE id=$1',[product]);
    await db.query('UPDATE ingredients SET on_hand=10 WHERE id=$1',[ingredient]);
    const changed = await anotherDevice.get(buyer);
    expect(changed.warnings).toHaveLength(2);
    expect(changed.items[0]).toMatchObject({quantity:2,unitPrice:41000,subtotal:82000});
    expect(await db.query('SELECT reserved FROM ingredients WHERE id=$1',[ingredient])).toEqual([{reserved:'0.000'}]);
  });

  it('serializes same-revision writes, replays a lost response, and rejects a reused key with different content',async () => {
    const request = {revision:0,requestId:randomUUID(),items:[line()]};
    const results = await Promise.all([carts.replace(buyer,request),carts.replace(buyer,request)]);
    expect(results[0]).toEqual(results[1]);
    await expect(carts.replace(buyer,{...request,items:[]})).rejects.toThrow('thay đổi');
    const race = await Promise.allSettled([2,3].map(quantity=>carts.replace(buyer,{revision:1,requestId:randomUUID(),items:[{...line(),quantity}]})));
    expect(race.filter(r=>r.status==='fulfilled')).toHaveLength(1);
    expect((await carts.get(buyer)).revision).toBe(2);
  });

  it('keeps a line identity across quantity edits and allocates a new one after removal',async () => {
    const write=(revision:number,items:ReturnType<typeof line>[])=>carts.replace(buyer,{revision,items,requestId:randomUUID()});
    const original = await write(0,[line()]);
    expect((await write(1,[{...line(),quantity:3}])).items[0].id).toBe(original.items[0].id);
    expect((await write(2,[])).items).toEqual([]);
    expect((await write(3,[line()])).items[0].id).not.toBe(original.items[0].id);
    await expect(write(4,[line(),line()])).rejects.toThrow('trùng');
    expect((await carts.get(buyer)).revision).toBe(4);
  });
});
