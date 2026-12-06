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
    return this.db.query<Ingredient[]>(`SELECT *, on_hand - reserved AS available,
      on_hand - reserved <= low_stock AS needs_restock FROM ingredients ORDER BY name, id`);
  }

  async history(id: number) {
    await this.ingredient(this.db.manager, id);
    return this.db.query(`SELECT * FROM ingredient_movements WHERE ingredient_id=$1 ORDER BY id DESC LIMIT 100`, [id]);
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
      const [row] = await tx.query<Ingredient[]>(`INSERT INTO ingredients(name,unit,low_stock)
        VALUES ($1,$2,$3) RETURNING *`, [dto.name.trim(), dto.unit, dto.lowStock]);
      await this.audit(tx, actor, null, row);
      return row;
    });
  }

  update(id: number, dto: UpdateIngredientDto, actor: number) {
    if (!Object.keys(dto).length) throw new BadRequestException('Cần ít nhất một thuộc tính để cập nhật.');
    return this.editMetadata(async tx => {
      const before = await this.ingredient(tx, id, true);
      checkWholePieces(before.unit, dto.lowStock);
      if (dto.active === false && !/^0(?:\.0+)?$/.test(before.reserved)) {
        throw new ConflictException('Nguyên liệu đang được giữ chỗ.');
      }
      await tx.query(`UPDATE ingredients SET name=COALESCE($2,name),
        low_stock=COALESCE($3,low_stock), active=COALESCE($4,active) WHERE id=$1`,
        [id, dto.name?.trim(), dto.lowStock, dto.active]);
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
      const [existing] = await tx.query(`SELECT m.*, (kind=$4 AND input_unit=$5 AND input_quantity=$6
        AND receipt_cost IS NOT DISTINCT FROM $7::numeric AND reason=$8 AND supplier_id IS NOT DISTINCT FROM $9::int
        AND invoice_reference IS NOT DISTINCT FROM $10::text) AS matches
        FROM ingredient_movements m WHERE ingredient_id=$1 AND actor_id=$2 AND request_id=$3`, [...keys,dto.supplierId ?? null,invoice]);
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
      const [movement] = await tx.query(`WITH quantity AS (
        SELECT $6::numeric * $9::numeric AS q
      ), change AS (
        SELECT CASE $4::text WHEN 'COUNT' THEN q - on_hand WHEN 'RECEIPT' THEN q ELSE -q END AS delta
        FROM ingredients, quantity WHERE id=$1
      ), posted AS (
        UPDATE ingredients i SET on_hand=i.on_hand+c.delta,
          unit_cost=CASE WHEN $4='RECEIPT' THEN round((i.on_hand*i.unit_cost+$7::numeric)/(i.on_hand+c.delta),6)
                    ELSE i.unit_cost END
        FROM change c WHERE i.id=$1 AND i.on_hand+c.delta >= i.reserved
            AND i.on_hand+c.delta < 1000000000000000
        RETURNING c.delta,i.on_hand,i.unit_cost
      ) INSERT INTO ingredient_movements(ingredient_id,actor_id,request_id,kind,input_unit,input_quantity,
          receipt_cost,reason,delta,balance,unit_cost_after,supplier_id,supplier_name,invoice_reference)
        SELECT $1,$2,$3,$4,$5,$6,$7,$8,delta,on_hand,unit_cost,$10,$11,$12 FROM posted RETURNING *`, [...keys, scale,dto.supplierId ?? null,supplier?.name ?? null,invoice]);
      if (!movement) throw new ConflictException('Số lượng ghi sổ vượt giới hạn hoặc lượng khả dụng.');
      return movement;
    });
  }
}
