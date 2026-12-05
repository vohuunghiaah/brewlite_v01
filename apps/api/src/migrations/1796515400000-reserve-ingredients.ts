import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ReserveIngredients1796515400000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      ALTER TABLE orders ADD COLUMN ingredient_checkout boolean NOT NULL DEFAULT false,
        ADD COLUMN expires_at timestamptz;
      CREATE INDEX orders_unpaid_expiry ON orders(expires_at,id)
        WHERE ingredient_checkout AND status IN ('PENDING','PAYMENT_FAILED');
      CREATE TABLE order_ingredient_reservations (
        order_id integer NOT NULL REFERENCES orders(id),
        ingredient_id integer NOT NULL REFERENCES ingredients(id),
        quantity numeric(18,3) NOT NULL CHECK (quantity>0),
        state varchar(12) NOT NULL DEFAULT 'HELD' CHECK (state IN ('HELD','RELEASED','CONSUMED')),
        changed_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (order_id,ingredient_id)
      );

      CREATE VIEW product_recipe_capacity AS
        WITH latest AS (SELECT DISTINCT ON (product_id,size) product_id,size,id
          FROM recipe_versions WHERE product_id IS NOT NULL ORDER BY product_id,size,version DESC)
        SELECT r.product_id,r.size,least(2147483647,min(CASE WHEN i.active
          THEN floor((i.on_hand-i.reserved)/l.quantity) ELSE 0 END))::integer AS capacity
        FROM latest r JOIN recipe_items l ON l.recipe_id=r.id JOIN ingredients i ON i.id=l.ingredient_id
        GROUP BY r.product_id,r.size;

      CREATE FUNCTION order_set_expiration() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.ingredient_checkout THEN
          NEW."createdAt" := statement_timestamp() AT TIME ZONE 'UTC';
          NEW.expires_at := statement_timestamp() + interval '10 minutes';
        END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER order_set_expiration BEFORE INSERT ON orders FOR EACH ROW EXECUTE FUNCTION order_set_expiration();

      CREATE FUNCTION hold_order_ingredients() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE need record;
      BEGIN
        IF NOT NEW.ingredient_checkout THEN RETURN NULL; END IF;
        IF NOT EXISTS (SELECT FROM order_items WHERE "orderId"=NEW.id) OR EXISTS (
          SELECT FROM order_items WHERE "orderId"=NEW.id AND
            NOT coalesce((recipe_snapshot->>'complete')::boolean,false)
        ) THEN RAISE EXCEPTION USING ERRCODE='BL001', MESSAGE='Thiếu công thức cho món, size hoặc topping.'; END IF;
        FOR need IN SELECT (ingredient->>'ingredientId')::integer AS id,
                   sum((ingredient->>'perServing')::numeric*l.quantity) AS needed
          FROM order_items l CROSS JOIN LATERAL jsonb_array_elements(l.recipe_snapshot->'components') c
          CROSS JOIN LATERAL jsonb_array_elements(c->'ingredients') ingredient
          WHERE l."orderId"=NEW.id GROUP BY 1 ORDER BY 1
        LOOP
          UPDATE ingredients SET reserved=reserved+need.needed
            WHERE id=need.id AND active AND on_hand-reserved>=need.needed;
          IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='BL002', MESSAGE='Không đủ nguyên liệu khả dụng cho toàn bộ giỏ.'; END IF;
          INSERT INTO order_ingredient_reservations(order_id,ingredient_id,quantity) VALUES(NEW.id,need.id,need.needed);
        END LOOP;
        RETURN NULL;
      END $$;
      CREATE CONSTRAINT TRIGGER hold_order_ingredients AFTER INSERT ON orders DEFERRABLE INITIALLY DEFERRED
        FOR EACH ROW EXECUTE FUNCTION hold_order_ingredients();

      ALTER TABLE ingredient_movements ADD COLUMN order_id integer REFERENCES orders(id),
        ADD CONSTRAINT inventory_order_usage UNIQUE (order_id,ingredient_id);
      CREATE FUNCTION settle_order_ingredients() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE held record; remaining ingredients%ROWTYPE;
      BEGIN
        IF NOT NEW.ingredient_checkout OR NEW.status=OLD.status OR NEW.status NOT IN ('PAID','EXPIRED','CANCELLED') THEN RETURN NEW; END IF;
        IF NEW.status='PAID' AND (OLD.status NOT IN ('PENDING','PAYMENT_FAILED') OR NEW.expires_at<=clock_timestamp())
          THEN RAISE EXCEPTION USING ERRCODE='BL003', MESSAGE='Đơn đã hết hạn thanh toán.'; END IF;
        FOR held IN SELECT * FROM order_ingredient_reservations WHERE order_id=NEW.id AND state='HELD'
                    ORDER BY ingredient_id FOR UPDATE LOOP
          UPDATE ingredients SET reserved=reserved-held.quantity,
            on_hand=on_hand-CASE WHEN NEW.status='PAID' THEN held.quantity ELSE 0 END
            WHERE id=held.ingredient_id RETURNING * INTO remaining;
          UPDATE order_ingredient_reservations SET state=CASE WHEN NEW.status='PAID' THEN 'CONSUMED' ELSE 'RELEASED' END,
            changed_at=clock_timestamp() WHERE order_id=NEW.id AND ingredient_id=held.ingredient_id;
          IF NEW.status='PAID' THEN
            INSERT INTO ingredient_movements(ingredient_id,actor_id,request_id,kind,input_unit,input_quantity,delta,balance,unit_cost_after,reason,order_id)
              VALUES(held.ingredient_id,NEW."userId",gen_random_uuid(),'ISSUE',remaining.unit,held.quantity,-held.quantity,
                remaining.on_hand,remaining.unit_cost,'Thanh toán đơn '||NEW.id,NEW.id);
          END IF;
        END LOOP;
        IF NEW.status='PAID' AND NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='BL003', MESSAGE='Giữ chỗ đã kết thúc.'; END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER settle_order_ingredients BEFORE UPDATE OF status ON orders FOR EACH ROW EXECUTE FUNCTION settle_order_ingredients();
    `);
  }

  down(): Promise<void> {
    throw new Error('Forward-only migration: preserve reservation and consumption history.');
  }
}
