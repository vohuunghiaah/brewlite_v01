import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ProductCatalog1796516700000 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query(`
      CREATE TABLE product_categories (
        id serial PRIMARY KEY,
        name varchar(100) NOT NULL CHECK (name=btrim(name) AND length(name)>0 AND lower(name COLLATE "vi-x-icu")<>lower('Tất cả' COLLATE "vi-x-icu")),
        active boolean NOT NULL DEFAULT true, revision integer NOT NULL DEFAULT 1
      );
      CREATE UNIQUE INDEX category_name_unique ON product_categories(lower(normalize(name, NFC) COLLATE "vi-x-icu"));
      INSERT INTO product_categories(name) VALUES ('Cà phê truyền thống'),('Espresso & Cold Brew'),
        ('Matcha & Cacao'),('Trà trái cây'),('Bánh ngọt'),('Khác');
      ALTER TABLE products ADD COLUMN category_id integer REFERENCES product_categories(id);
      CREATE INDEX catalog_product_category ON products(category_id);
      CREATE TABLE catalog_seed_map (
        source_name text PRIMARY KEY, category_id integer NOT NULL REFERENCES product_categories(id),
        product_id integer UNIQUE REFERENCES products(id) ON DELETE SET NULL, initialized boolean NOT NULL DEFAULT false
      );
      INSERT INTO catalog_seed_map(source_name,category_id,product_id,initialized)
        SELECT s.name,c.id,p.id,p.id IS NOT NULL FROM (VALUES
          ('Cà phê Latte','Espresso & Cold Brew'),('Trà đào','Trà trái cây'),('Cacao sữa','Matcha & Cacao'),
          ('Nước suối','Khác'),('Cà phê đen đá','Cà phê truyền thống'),('Cà phê sữa đá','Cà phê truyền thống'),
          ('Bạc xỉu','Cà phê truyền thống'),('Espresso','Espresso & Cold Brew'),('Americano đá','Espresso & Cold Brew'),
          ('Cappuccino','Espresso & Cold Brew'),('Caramel Macchiato','Espresso & Cold Brew'),('Cold Brew cam','Espresso & Cold Brew'),
          ('Matcha Latte','Matcha & Cacao'),('Trà vải','Trà trái cây'),('Trà chanh mật ong','Trà trái cây')
        ) s(name,category) JOIN product_categories c ON c.name=s.category
        LEFT JOIN LATERAL (SELECT id FROM products WHERE name=s.name ORDER BY id LIMIT 1) p ON true;
      UPDATE products p SET category_id=m.category_id FROM catalog_seed_map m WHERE p.id=m.product_id;
      CREATE TABLE catalog_changes (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, entity text NOT NULL, record_id integer NOT NULL,
        actor_id integer REFERENCES users(id), before_value jsonb, after_value jsonb, created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE FUNCTION record_catalog_change() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE previous jsonb; current_value jsonb;
      BEGIN
        IF TG_OP <> 'INSERT' THEN previous := to_jsonb(OLD); END IF;
        IF TG_OP <> 'DELETE' THEN current_value := to_jsonb(NEW); END IF;
        IF TG_TABLE_NAME='products' THEN
          previous := previous - ARRAY['stock','version','updatedAt','createdAt'];
          current_value := current_value - ARRAY['stock','version','updatedAt','createdAt'];
        END IF;
        IF previous IS DISTINCT FROM current_value THEN
          INSERT INTO catalog_changes(entity,record_id,actor_id,before_value,after_value)
            VALUES(TG_TABLE_NAME,coalesce(NEW.id,OLD.id),nullif(current_setting('brewlite.catalog_actor',true),'')::integer,previous,current_value);
        END IF;
        RETURN NULL;
      END $$;
      CREATE TRIGGER product_changes AFTER INSERT OR UPDATE OR DELETE ON products FOR EACH ROW EXECUTE FUNCTION record_catalog_change();
      CREATE TRIGGER category_changes AFTER INSERT OR UPDATE OR DELETE ON product_categories FOR EACH ROW EXECUTE FUNCTION record_catalog_change();
    `);
  }
  down(): Promise<void> { throw new Error('Forward-only migration: preserve catalog history.'); }
}
