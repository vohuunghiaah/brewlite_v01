import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import { type BaseUnit, CreateIngredientDto, RecordMovementDto, UpdateIngredientDto } from './inventory.dto';

export interface Ingredient {
  id: number;
  unit: BaseUnit;
  active: boolean;
  name: string;
  on_hand: string;
  reserved: string;
  unit_cost: string;
  lot_tracked:boolean;
  low_stock: string;
}

function checkWholePieces(unit: BaseUnit, amount?: string) {
  if (unit === 'piece' && amount && /\.\d*[1-9]/.test(amount)) {
    throw new BadRequestException('Nguyên liệu đếm theo cái yêu cầu số nguyên.');
  }
}

@Injectable()
export class InventoryService {
  constructor(private readonly db: DataSource) {}

  list() {
    return this.db.query<Ingredient[]>(`SELECT *, saleable_ingredient(ingredients) AS available,
      saleable_ingredient(ingredients) <= low_stock AS needs_restock FROM ingredients ORDER BY name, id`);
  }

  async history(id: number) {
    await this.ingredient(this.db.manager, id);
    return this.db.query(`SELECT m.*,l.code AS lot_code,l.expires_on::text AS expires_on,
      (SELECT jsonb_agg(jsonb_build_object('code',ol.code,'quantity',a.quantity::text) ORDER BY ol.expires_on,ol.id)
        FROM order_lot_allocations a JOIN ingredient_lots ol ON ol.id=a.lot_id
        WHERE a.order_id=m.order_id AND a.ingredient_id=m.ingredient_id) AS allocations
      FROM ingredient_movements m LEFT JOIN ingredient_lots l ON l.id=m.lot_id
      WHERE m.ingredient_id=$1 ORDER BY m.id DESC LIMIT 100`, [id]);
  }

  async lots(id:number) {
    await this.ingredient(this.db.manager,id);
    return this.db.query(`SELECT id,code,expires_on::text AS "expiresOn",on_hand,reserved,
      expires_on<((statement_timestamp()+interval '10 minutes') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS unavailable
      FROM ingredient_lots WHERE ingredient_id=$1 ORDER BY expires_on,id`,[id]);
  }

  private async ingredient(tx: EntityManager, id: number, lock = false) {
    const [row] = await tx.query<Ingredient[]>(`SELECT * FROM ingredients WHERE id=$1 ${lock ? 'FOR UPDATE' : ''}`, [id]);
    if (!row) throw new NotFoundException('Không tìm thấy nguyên liệu.');
    return row;
  }

  private async editMetadata(fn: (tx: EntityManager) => Promise<Ingredient>) {
    try {
      return await this.db.transaction(fn);
    } catch (error) {
      if (error instanceof QueryFailedError && error.driverError.constraint === 'ingredient_name_unique') {
        throw new ConflictException('Tên nguyên liệu đã tồn tại.');
      }
      throw error;
    }
  }

  create(dto: CreateIngredientDto, actor: number) {
    checkWholePieces(dto.unit, dto.lowStock);
    return this.editMetadata(async tx => {
      const [row] = await tx.query<Ingredient[]>(`INSERT INTO ingredients(name,unit,low_stock,lot_tracked)
        VALUES ($1,$2,$3,$4) RETURNING *`, [dto.name.trim(), dto.unit, dto.lowStock,dto.lotTracked ?? false]);
      await this.audit(tx, actor, null, row);
      return row;
    });
  }

  update(id: number, dto: UpdateIngredientDto, actor: number) {
    if (!Object.keys(dto).length) throw new BadRequestException('Cần ít nhất một thuộc tính để cập nhật.');
    return this.editMetadata(async tx => {
      const before = await this.ingredient(tx, id, true);
      checkWholePieces(before.unit, dto.lowStock);
      if (dto.lotTracked!==undefined && dto.lotTracked!==before.lot_tracked && (before.lot_tracked || Number(before.on_hand)!==0))
        throw new ConflictException('Chỉ có thể bật quản lý lô khi nguyên liệu chưa có số dư. Nguyên liệu đã theo lô cần tiếp tục ghi phiếu theo lô.');
      if (dto.active === false && !/^0(?:\.0+)?$/.test(before.reserved)) {
        throw new ConflictException('Nguyên liệu đang được giữ chỗ.');
      }
      await tx.query(`UPDATE ingredients SET name=COALESCE($2,name),
        low_stock=COALESCE($3,low_stock), active=COALESCE($4,active),lot_tracked=COALESCE($5,lot_tracked) WHERE id=$1`,
        [id, dto.name?.trim(), dto.lowStock, dto.active,dto.lotTracked]);
      const after = await this.ingredient(tx, id);
      await this.audit(tx, actor, before, after);
      return after;
    });
  }

  private audit(tx: EntityManager, actor: number, before: Ingredient | null, after: Ingredient) {
    return tx.query(`INSERT INTO ingredient_changes(ingredient_id,actor_id,before_value,after_value)
      VALUES ($1,$2,$3,$4)`, [after.id, actor, before, after]);
  }

  record(id: number, dto: RecordMovementDto, actor: number) {
    const reason = dto.reason.trim();
    const code=dto.lotCode?.trim() ?? null;
    const expires=dto.expiresOn ?? null;
    if(expires && (!code || dto.kind!=='RECEIPT' || expires.startsWith('0000'))) throw new BadRequestException('Hạn dùng chỉ ghi lúc nhập lô.');
    const invoice = dto.invoiceReference?.trim() ?? null;
    if ((dto.supplierId && dto.kind !== 'RECEIPT') || (invoice && !dto.supplierId))
      throw new BadRequestException('Chứng từ và nhà cung cấp chỉ dùng với phiếu nhập có nhà cung cấp.');
    if (dto.kind !== 'RECEIPT' && dto.receiptCost !== undefined) {
      throw new BadRequestException('Giá nhập chỉ áp dụng cho phiếu nhập.');
    }
    if (dto.kind !== 'COUNT' && /^0(?:\.0+)?$/.test(dto.quantity)) {
      throw new BadRequestException('Số lượng phải lớn hơn 0.');
    }

    return this.db.transaction(async tx => {
      const row = await this.ingredient(tx, id, true);
      const keys = [id, actor, dto.requestId, dto.kind, dto.unit, dto.quantity, dto.receiptCost ?? null, reason];
      const [existing] = await tx.query(`SELECT m.*,l.code AS lot_code,l.expires_on::text AS expires_on, (kind=$4 AND input_unit=$5 AND input_quantity=$6
        AND receipt_cost IS NOT DISTINCT FROM $7::numeric AND reason=$8 AND supplier_id IS NOT DISTINCT FROM $9::int
        AND invoice_reference IS NOT DISTINCT FROM $10::text AND l.code IS NOT DISTINCT FROM $11::varchar
        AND (CASE WHEN kind='RECEIPT' THEN l.expires_on END) IS NOT DISTINCT FROM $12::date) AS matches
        FROM ingredient_movements m LEFT JOIN ingredient_lots l ON l.id=m.lot_id
        WHERE m.ingredient_id=$1 AND actor_id=$2 AND request_id=$3`, [...keys,dto.supplierId ?? null,invoice,code,expires]);
      if (existing) {
        const { matches, ...movement } = existing;
        if (!matches) throw new ConflictException('Mã phiếu đã được dùng cho nội dung khác.');
        return movement;
      }
      if (!row.active) throw new ConflictException('Nguyên liệu đã ngừng sử dụng.');
      const [supplier] = dto.supplierId ? await tx.query('SELECT name,active FROM suppliers WHERE id=$1 FOR SHARE',[dto.supplierId]) : [];
      if (dto.supplierId && !supplier?.active) throw new ConflictException('Nhà cung cấp không tồn tại hoặc đã ngừng giao hàng.');
      const base = dto.unit === 'kg' ? 'g' : dto.unit === 'l' ? 'ml' : dto.unit;
      if (row.unit !== base) throw new BadRequestException('Đơn vị không tương thích với nguyên liệu.');
      checkWholePieces(base, dto.quantity);
      const scale = dto.unit === 'kg' || dto.unit === 'l' ? 1000 : 1;
      if (row.lot_tracked!==!!code || (code && dto.kind==='RECEIPT' && !expires))
        throw new BadRequestException('Kiểm tra mã lô và hạn dùng theo chế độ quản lý của nguyên liệu.');
      if (code && expires) {
        await tx.query('INSERT INTO ingredient_lots(ingredient_id,code,expires_on) VALUES($1,$2,$3) ON CONFLICT(ingredient_id,code) DO NOTHING',[id,code,expires]);
      }
      const [lot] = code ? await tx.query(`SELECT id,on_hand,expires_on::text AS expires,
        expires_on<(clock_timestamp() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS expired
        FROM ingredient_lots WHERE ingredient_id=$1 AND code=$2 FOR UPDATE`,[id,code]) : [];
      if(code && (!lot || (expires && expires!==lot.expires) || (dto.kind==='ISSUE' && lot.expired)))
        throw new ConflictException('Lô không tồn tại, hạn dùng không khớp hoặc lô xuất đã hết hạn.');
      const [movement] = await tx.query(`WITH quantity AS (
        SELECT $6::numeric * $9::numeric AS q
      ), change AS (
        SELECT CASE $4::text WHEN 'COUNT' THEN q - coalesce($14::numeric,on_hand) WHEN 'RECEIPT' THEN q ELSE -q END AS delta
        FROM ingredients, quantity WHERE id=$1
      ), posted AS (
        UPDATE ingredients i SET on_hand=i.on_hand+c.delta,
          unit_cost=CASE WHEN $4='RECEIPT' THEN round((i.on_hand*i.unit_cost+$7::numeric)/(i.on_hand+c.delta),6)
                    ELSE i.unit_cost END
        FROM change c WHERE i.id=$1 AND i.on_hand+c.delta >= i.reserved
            AND i.on_hand+c.delta < 1000000000000000
        RETURNING c.delta,i.on_hand,i.unit_cost
      ) INSERT INTO ingredient_movements(ingredient_id,actor_id,request_id,kind,input_unit,input_quantity,
          receipt_cost,reason,delta,balance,unit_cost_after,supplier_id,supplier_name,invoice_reference,lot_id)
        SELECT $1,$2,$3,$4,$5,$6,$7,$8,delta,on_hand,unit_cost,$10,$11,$12,$13 FROM posted RETURNING *`, [...keys, scale,dto.supplierId ?? null,supplier?.name ?? null,invoice,lot?.id ?? null,lot?.on_hand ?? null]);
      if (!movement) throw new ConflictException('Số lượng ghi sổ vượt giới hạn hoặc lượng khả dụng.');
      if (lot) {
        const updated = await tx.query('UPDATE ingredient_lots SET on_hand=on_hand+$2 WHERE id=$1 AND on_hand+$2>=reserved RETURNING id',[lot.id,movement.delta]);
        if (!updated[1]) throw new ConflictException('Số lượng vượt tồn khả dụng của lô.');
      }
      return {...movement,lot_code:code,expires_on:lot?.expires ?? null};
    });
  }
}
