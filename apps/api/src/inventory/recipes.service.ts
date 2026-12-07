import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AvailabilityDto, CartRecipeLineDto, PublishRecipeDto, RecipePreviewDto } from './recipes.dto';

@Injectable()
export class RecipesService {
  constructor(private readonly db: DataSource) {}

  async toppings(): Promise<string[]> {
    const rows: {code:string}[] = await this.db.query("SELECT code FROM menu_options WHERE kind='TOPPING' ORDER BY id");
    return rows.map(row=>row.code);
  }

  list() {
    return this.db.query(`SELECT r.*, p.name AS product_name,
      jsonb_agg(jsonb_build_object('ingredientId',i.id,'name',i.name,'unit',i.unit,'quantity',l.quantity::text)
                ORDER BY i.id) AS items
      FROM recipe_versions r LEFT JOIN products p ON p.id=r.product_id
      JOIN recipe_items l ON l.recipe_id=r.id JOIN ingredients i ON i.id=l.ingredient_id
      GROUP BY r.id,p.name ORDER BY r.id DESC`);
  }

  publish(dto: PublishRecipeDto, actor: number) {
    const variant = dto.productId !== undefined && dto.size !== undefined && dto.topping === undefined;
    const topping = dto.topping !== undefined && dto.productId === undefined && dto.size === undefined;
    if (!variant && !topping) throw new BadRequestException('Chọn một sản phẩm và size, hoặc một topping.');
    const ids = dto.items.map(item => item.ingredientId);
    if (new Set(ids).size !== ids.length || dto.items.some(item => /^0(?:\.0+)?$/.test(item.quantity))) {
      throw new BadRequestException('Mỗi nguyên liệu xuất hiện một lần và có định mức dương.');
    }

    return this.db.transaction(async tx => {
      if (topping && !(await tx.query("SELECT id FROM menu_options WHERE kind='TOPPING' AND code=$1",[dto.topping])).length) {
        throw new BadRequestException('Topping không tồn tại.');
      }
      const key = variant ? `product:${dto.productId}:${dto.size}` : `topping:${dto.topping}`;
      await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 42))', [key]);
      const target = [dto.productId ?? null, dto.size ?? null, dto.topping ?? null];
      if (variant && !(await tx.query('SELECT id FROM products WHERE id=$1 FOR KEY SHARE',[dto.productId])).length) {
        throw new NotFoundException('Sản phẩm không tồn tại.');
      }
      const [{ version }] = await tx.query(`SELECT coalesce(max(version),0) AS version FROM recipe_versions
        WHERE product_id IS NOT DISTINCT FROM $1 AND size IS NOT DISTINCT FROM $2 AND topping IS NOT DISTINCT FROM $3`, target);
      if (version !== dto.previousVersion) throw new ConflictException('Công thức đã thay đổi. Hãy tải phiên bản mới nhất.');
      const ingredients: { id: number; unit: string }[] = await tx.query(
        'SELECT id,unit FROM ingredients WHERE active AND id=ANY($1::int[]) ORDER BY id FOR SHARE',[ids]);
      const units = new Map(ingredients.map(i => [i.id,i.unit]));
      if (units.size !== ids.length) throw new BadRequestException('Nguyên liệu không tồn tại hoặc đã ngừng sử dụng.');
      if (dto.items.some(i => units.get(i.ingredientId) === 'piece' && /\.\d*[1-9]/.test(i.quantity))) {
        throw new BadRequestException('Định mức theo cái yêu cầu số nguyên.');
      }
      const [recipe] = await tx.query(`INSERT INTO recipe_versions(product_id,size,topping,version,author_id)
        VALUES($1,$2,$3,$4,$5) RETURNING *`,[...target,version+1,actor]);
      await tx.query(`INSERT INTO recipe_items(recipe_id,ingredient_id,quantity)
        SELECT $1, "ingredientId",quantity FROM jsonb_to_recordset($2) AS l("ingredientId" int,quantity numeric)`,
        [recipe.id,JSON.stringify(dto.items)]);
      return recipe;
    });
  }

  async availability(dto: AvailabilityDto) {
    const result = await this.calculate([dto.selection], dto.cart);
    return { capacity: Math.min(2147483647, Number(result.capacity)) };
  }

  preview(dto: RecipePreviewDto, tx = this.db.manager) {
    return this.calculate(dto.items, [], tx);
  }

  private async calculate(selection: CartRecipeLineDto[], cart: CartRecipeLineDto[], tx: EntityManager = this.db.manager) {
    const recipeRows = (lines: CartRecipeLineDto[], fixed: boolean) =>
      lines.map(({ productId, size, quantity, toppings }) => ({ productId, size, quantity, toppings, fixed }));
    const rows = [...recipeRows(selection, false), ...recipeRows(cart, true)];

    // One PostgreSQL snapshot covers selected recipe versions, availability and costs.
    const [result] = await tx.query(`WITH cart AS (
      SELECT * FROM jsonb_to_recordset($1::jsonb) AS l("productId" int,size text,quantity int,toppings jsonb,fixed boolean)
    ), components AS (
      SELECT "productId" AS product_id,size,NULL::text AS topping,quantity,fixed FROM cart
      UNION ALL
      SELECT NULL,NULL,topping,quantity,fixed FROM cart CROSS JOIN LATERAL jsonb_array_elements_text(toppings) AS t(topping)
    ), selected AS (
      SELECT c.*,r.id FROM components c LEFT JOIN LATERAL (
        SELECT id FROM recipe_versions r WHERE r.product_id IS NOT DISTINCT FROM c.product_id
        AND r.size IS NOT DISTINCT FROM c.size AND r.topping IS NOT DISTINCT FROM c.topping
        ORDER BY r.version DESC LIMIT 1
      ) r ON true
    ), needs AS (
      SELECT i.id,i.name,i.unit,i.active,i.unit_cost,saleable_ingredient(i) AS available,
             sum(CASE WHEN s.fixed THEN s.quantity*l.quantity ELSE 0 END) AS in_cart,
             sum(CASE WHEN s.fixed THEN 0 ELSE s.quantity*l.quantity END) AS required
      FROM selected s JOIN recipe_items l ON l.recipe_id=s.id JOIN ingredients i ON i.id=l.ingredient_id
      GROUP BY i.id
    ), coverage AS (
      SELECT NOT EXISTS(SELECT FROM selected WHERE id IS NULL) AS complete,
             NOT EXISTS(SELECT FROM cart c LEFT JOIN products p ON p.id=c."productId"
                         WHERE p.id IS NULL OR NOT p."isAvailable" OR menu_surcharge(c.size,c.toppings) IS NULL) AS sellable
    ) SELECT complete, CASE WHEN complete AND sellable THEN coalesce(
        (SELECT min(CASE WHEN NOT active OR available<in_cart THEN 0
          WHEN required>0 THEN floor((available-in_cart)/required) END) FROM needs),0) ELSE 0 END::text AS capacity,
      CASE WHEN complete THEN (SELECT round(sum(required*unit_cost),2)::text FROM needs) END AS cost,
      (SELECT coalesce(jsonb_agg(jsonb_build_object('ingredientId',id,'name',name,'unit',unit,
             'required',required::text,'available',available::text) ORDER BY id),'[]') FROM needs) AS ingredients,
      (SELECT coalesce(jsonb_agg(DISTINCT id) FILTER (WHERE id IS NOT NULL),'[]') FROM selected) AS "recipeIds"
      FROM coverage`, [JSON.stringify(rows)]);
    return result;
  }
}
