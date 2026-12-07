import type { MigrationInterface, QueryRunner } from 'typeorm';

export class PerishableLots1796516600000 implements MigrationInterface {
  async up(db:QueryRunner) {
    await db.query(`
      ALTER TABLE ingredients ADD COLUMN lot_tracked boolean NOT NULL DEFAULT false;
      CREATE TABLE ingredient_lots (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, ingredient_id int NOT NULL REFERENCES ingredients(id),
        code varchar(80) NOT NULL CHECK (length(btrim(code))>0),expires_on date NOT NULL,
        on_hand numeric(18,3) NOT NULL DEFAULT 0,reserved numeric(18,3) NOT NULL DEFAULT 0,
        CHECK(on_hand>=reserved AND reserved>=0),UNIQUE(ingredient_id,code),UNIQUE(ingredient_id,id)
      );
      CREATE INDEX ingredient_lots_fefo ON ingredient_lots(ingredient_id,expires_on,id) WHERE on_hand>reserved;
      ALTER TABLE ingredient_movements ADD COLUMN lot_id bigint,
        ADD CONSTRAINT movement_lot_ingredient FOREIGN KEY(ingredient_id,lot_id) REFERENCES ingredient_lots(ingredient_id,id);
      CREATE TABLE order_lot_allocations (
        order_id int NOT NULL,ingredient_id int NOT NULL,lot_id bigint NOT NULL,
        quantity numeric(18,3) NOT NULL CHECK(quantity>0),PRIMARY KEY(order_id,ingredient_id,lot_id),
        FOREIGN KEY(order_id,ingredient_id) REFERENCES order_ingredient_reservations(order_id,ingredient_id),
        FOREIGN KEY(ingredient_id,lot_id) REFERENCES ingredient_lots(ingredient_id,id)
      );
      CREATE FUNCTION saleable_ingredient(i ingredients) RETURNS numeric LANGUAGE sql STABLE AS $$
        SELECT CASE WHEN i.lot_tracked THEN coalesce((SELECT sum(l.on_hand-l.reserved) FROM ingredient_lots l
          WHERE l.ingredient_id=i.id AND l.on_hand>l.reserved
            AND l.expires_on>=((statement_timestamp()+interval '10 minutes') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date),0)
          ELSE i.on_hand-i.reserved END::numeric(18,3)
      $$;
      CREATE OR REPLACE VIEW product_recipe_capacity AS
        WITH latest AS (SELECT DISTINCT ON (product_id,size) product_id,size,id FROM recipe_versions
          WHERE product_id IS NOT NULL ORDER BY product_id,size,version DESC)
        SELECT r.product_id,r.size,least(2147483647,min(CASE WHEN i.active THEN floor(saleable_ingredient(i)/l.quantity) ELSE 0 END))::integer AS capacity
        FROM latest r JOIN recipe_items l ON l.recipe_id=r.id JOIN ingredients i ON i.id=l.ingredient_id GROUP BY r.product_id,r.size;
      CREATE FUNCTION allocate_order_lots() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE needed numeric:=NEW.quantity; lot record; portion numeric; valid_day date;
      BEGIN
        IF NOT (SELECT lot_tracked FROM ingredients WHERE id=NEW.ingredient_id) THEN RETURN NULL; END IF;
        SELECT (expires_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date INTO valid_day FROM orders WHERE id=NEW.order_id;
        FOR lot IN SELECT id,on_hand-reserved AS available FROM ingredient_lots WHERE ingredient_id=NEW.ingredient_id
          AND expires_on>=valid_day AND on_hand>reserved ORDER BY expires_on,id FOR UPDATE LOOP
          portion:=least(needed,lot.available);
          UPDATE ingredient_lots SET reserved=reserved+portion WHERE id=lot.id;
          INSERT INTO order_lot_allocations VALUES(NEW.order_id,NEW.ingredient_id,lot.id,portion);
          needed:=needed-portion;
          EXIT WHEN needed=0;
        END LOOP;
        IF needed>0 THEN RAISE EXCEPTION USING ERRCODE='BL002',MESSAGE='Không đủ nguyên liệu còn hạn cho thời gian giữ đơn.'; END IF;
        RETURN NULL;
      END $$;
      CREATE TRIGGER allocate_order_lots AFTER INSERT ON order_ingredient_reservations FOR EACH ROW EXECUTE FUNCTION allocate_order_lots();
      CREATE FUNCTION settle_order_lots() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        UPDATE ingredient_lots l SET reserved=l.reserved-a.quantity,
          on_hand=l.on_hand-CASE WHEN NEW.state='CONSUMED' THEN a.quantity ELSE 0 END
          FROM order_lot_allocations a WHERE a.order_id=NEW.order_id AND a.ingredient_id=NEW.ingredient_id AND l.id=a.lot_id;
        RETURN NULL;
      END $$;
      CREATE TRIGGER settle_order_lots AFTER UPDATE OF state ON order_ingredient_reservations
        FOR EACH ROW WHEN (OLD.state='HELD' AND NEW.state IN ('CONSUMED','RELEASED')) EXECUTE FUNCTION settle_order_lots();
    `);
  }
  down():Promise<void> {throw new Error('Forward-only migration: preserve lot traceability.');}
}
