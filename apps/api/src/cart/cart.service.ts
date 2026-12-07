import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { RecipesService } from '../inventory/recipes.service';
import { CartLineDto, ReplaceCartDto } from './cart.dto';

export function normalizeCartLine(line:CartLineDto) {
  const toppings = [...line.toppings].sort();
  const note = line.note.trim();
  const key = [line.productId,line.size,toppings.join('+'),note.toLowerCase()].join('__');
  return {productId:line.productId, size:line.size, toppings, note, quantity:line.quantity, key};
}

type StoredLine = ReturnType<typeof normalizeCartLine> & {
  id:string; productName:string; imageUrl:string|null; basePrice:string; savedBasePrice:string; isAvailable:boolean; surcharge:number|null; savedSurcharge:number|null;
};

@Injectable()
export class CartService {
  constructor(private readonly db:DataSource, private readonly recipes:RecipesService) {}

  get(userId:number) {
    return this.db.transaction('REPEATABLE READ', tx => this.read(tx,userId));
  }

  async read(tx:EntityManager,userId:number) {
    const [cart] = await tx.query('SELECT revision FROM carts WHERE user_id=$1',[userId]);
    const rows:StoredLine[] = await tx.query(`SELECT c.id,c.line_key AS key,c.product_id AS "productId",
      p.name AS "productName",p."imageUrl",p.price AS "basePrice",c.base_price AS "savedBasePrice",p."isAvailable",
      menu_surcharge(c.size,c.toppings) AS surcharge,c.option_price AS "savedSurcharge",c.size,c.toppings,c.note,c.quantity FROM cart_items c JOIN products p ON p.id=c.product_id
      WHERE c.user_id=$1 ORDER BY c.position,c.id`,[userId]);
    const warnings:string[] = [];
    const items = rows.map(row => {
      if (!row.isAvailable) warnings.push(row.productName+' đã ngừng bán.');
      if (row.basePrice !== row.savedBasePrice) warnings.push(row.productName+' đã đổi giá từ '+row.savedBasePrice+' thành '+row.basePrice+' đồng.');
      if (row.surcharge===null) warnings.push(row.productName+' có size hoặc topping đã ngừng bán. Hãy sửa lựa chọn.');
      else if (row.surcharge!==row.savedSurcharge) warnings.push(row.productName+' đã đổi giá phụ thu. Hãy xác nhận giá mới.');
      const extra = row.surcharge ?? row.savedSurcharge ?? 0;
      const cents = Math.round(Number(row.basePrice)*100) + extra*100;
      return {id:row.id,key:row.key,productId:row.productId,productName:row.productName,imageUrl:row.imageUrl,
        basePrice:Number(row.basePrice),size:row.size,toppings:row.toppings,note:row.note,quantity:row.quantity,
        unitPrice:cents/100,subtotal:cents*row.quantity/100};
    });
    if (items.length) {
      const preview = await this.recipes.preview({items},tx);
      if (!preview.complete) warnings.push('Có size hoặc topping chưa có công thức. Vui lòng kiểm tra giỏ.');
      else if (Number(preview.capacity)<1) warnings.push('Không đủ nguyên liệu cho toàn bộ giỏ hiện tại.');
    }
    return {revision:cart?.revision ?? 0, items, warnings};
  }

  async replace(userId:number,dto:ReplaceCartDto) {
    const items = dto.items.map(normalizeCartLine);
    if (new Set(items.map(item => item.key)).size !== items.length) throw new BadRequestException('Giỏ có dòng món trùng.');
    const fingerprint = createHash('sha256').update(JSON.stringify([dto.revision,items])).digest('hex');
    return this.db.transaction(async tx => {
      await tx.query('INSERT INTO carts(user_id) VALUES($1) ON CONFLICT DO NOTHING',[userId]);
      const [cart] = await tx.query('SELECT * FROM carts WHERE user_id=$1 FOR UPDATE',[userId]);
      if (dto.guestImportId) {
        const imported = await tx.query('INSERT INTO cart_imports(user_id,import_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING import_id',[userId,dto.guestImportId]);
        if (!imported.length) return this.read(tx,userId);
      }
      if (cart.last_request === dto.requestId && cart.last_fingerprint === fingerprint) return this.read(tx,userId);
      if (cart.last_request === dto.requestId || cart.revision !== dto.revision) {
        throw new ConflictException('Giỏ hàng đã thay đổi. Hãy tải lại giỏ trước khi chỉnh sửa.');
      }
      await tx.query('SELECT pg_advisory_xact_lock_shared(17965169,1)');
      const [invalid] = await tx.query(`SELECT 1 FROM jsonb_to_recordset($1::jsonb) AS l(key text,size text,toppings jsonb,quantity int)
        WHERE menu_surcharge(l.size,l.toppings) IS NULL AND NOT EXISTS (SELECT FROM cart_items c
          WHERE c.user_id=$2 AND c.line_key=l.key AND c.quantity>=l.quantity) LIMIT 1`,[JSON.stringify(items),userId]);
      if (invalid) throw new BadRequestException('Có size hoặc topping đã ngừng bán. Hãy sửa lựa chọn.');
      const productIds = [...new Set(items.map(item => item.productId))];
      const products = await tx.query('SELECT id FROM products WHERE id=ANY($1::int[]) ORDER BY id FOR SHARE',[productIds]);
      if (products.length !== productIds.length) throw new BadRequestException('Có sản phẩm không tồn tại.');
      await tx.query('DELETE FROM cart_items WHERE user_id=$1 AND NOT(line_key=ANY($2::text[]))',[userId,items.map(item=>item.key)]);
      await tx.query(`INSERT INTO cart_items(user_id,product_id,line_key,size,toppings,note,quantity,units_added,base_price,option_price,position)
        SELECT $1,p.id,l.key,l.size,l.toppings,l.note,l.quantity,l.quantity,p.price,menu_surcharge(l.size,l.toppings),l.position
        FROM jsonb_to_recordset($2::jsonb) AS l("productId" int,key text,size text,toppings jsonb,note text,quantity int,position int)
        JOIN products p ON p.id=l."productId"
        ON CONFLICT(user_id,line_key) DO UPDATE SET position=excluded.position, note=excluded.note, quantity=excluded.quantity,
          base_price=excluded.base_price, option_price=coalesce(excluded.option_price,cart_items.option_price), units_added=cart_items.units_added+greatest(0,excluded.quantity-cart_items.quantity)`,
        [userId,JSON.stringify(items.map((item,position)=>({...item,position})))]);
      await tx.query('UPDATE carts SET revision=revision+1,last_request=$2,last_fingerprint=$3,updated_at=now() WHERE user_id=$1',
        [userId,dto.requestId,fingerprint]);
      return this.read(tx,userId);
    });
  }
}
