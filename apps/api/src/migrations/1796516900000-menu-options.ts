import type { MigrationInterface, QueryRunner } from 'typeorm';

export class MenuOptions1796516900000 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query(`
      CREATE TABLE menu_options (
        id serial PRIMARY KEY, kind text NOT NULL CHECK(kind IN ('SIZE','TOPPING')), code varchar(100) NOT NULL,
        label varchar(100) NOT NULL CHECK(length(btrim(label))>0), price integer NOT NULL CHECK(price BETWEEN 0 AND 999999),
        active boolean NOT NULL DEFAULT true, revision integer NOT NULL DEFAULT 1,
        UNIQUE(kind,code), CHECK(kind<>'SIZE' OR code IN ('SMALL','MEDIUM','LARGE'))
      );
      CREATE UNIQUE INDEX menu_option_labels ON menu_options(kind,lower(normalize(label,NFC) COLLATE "vi-x-icu"));
      INSERT INTO menu_options(kind,code,label,price) VALUES
        ('SIZE','SMALL','Nhỏ (S)',0),('SIZE','MEDIUM','Vừa (M)',5000),('SIZE','LARGE','Lớn (L)',10000),
        ('TOPPING','Kem cheese','Kem cheese',10000),('TOPPING','Trân châu trắng','Trân châu trắng',8000),
        ('TOPPING','Thạch đào','Thạch đào',8000),('TOPPING','Sốt caramel','Sốt caramel',6000),
        ('TOPPING','Thạch sương sáo','Thạch sương sáo',6000);
      CREATE TRIGGER menu_option_changes AFTER INSERT OR UPDATE OR DELETE ON menu_options FOR EACH ROW EXECUTE FUNCTION record_catalog_change();
      CREATE FUNCTION menu_surcharge(selected_size text, selected_toppings jsonb) RETURNS integer
        LANGUAGE sql STABLE AS $$
          WITH requested(kind,code) AS (SELECT 'SIZE',selected_size UNION ALL
            SELECT 'TOPPING',value FROM jsonb_array_elements_text(selected_toppings))
          SELECT CASE WHEN count(o.id)=count(*) THEN sum(o.price)::int END FROM requested r
            LEFT JOIN menu_options o ON o.kind=r.kind AND o.code=r.code AND o.active
        $$;
      ALTER TABLE cart_items ADD COLUMN option_price integer;
      UPDATE cart_items SET option_price=menu_surcharge(size,toppings);
      CREATE OR REPLACE VIEW product_recipe_capacity AS
        WITH latest AS (SELECT DISTINCT ON (product_id,size) product_id,size,id FROM recipe_versions
          WHERE product_id IS NOT NULL ORDER BY product_id,size,version DESC)
        SELECT r.product_id,r.size,least(2147483647,min(CASE WHEN i.active THEN floor(saleable_ingredient(i)/l.quantity) ELSE 0 END))::integer AS capacity
        FROM latest r JOIN menu_options o ON o.kind='SIZE' AND o.code=r.size AND o.active
        JOIN recipe_items l ON l.recipe_id=r.id JOIN ingredients i ON i.id=l.ingredient_id GROUP BY r.product_id,r.size;
    `);
  }
  down(): Promise<void> { throw new Error('Forward-only migration: preserve option prices and audit history.'); }
}
