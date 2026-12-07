import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AccountCarts1796515500000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    await runner.query(`
      CREATE TABLE carts (
        user_id integer PRIMARY KEY REFERENCES users(id),
        revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
        last_request uuid, last_fingerprint char(64),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE cart_items (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id integer NOT NULL REFERENCES carts(user_id),
        product_id integer NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
        line_key text NOT NULL, size varchar(10) NOT NULL CHECK (size IN ('SMALL','MEDIUM','LARGE')),
        toppings jsonb NOT NULL CHECK (jsonb_typeof(toppings)='array'),
        note varchar(255) NOT NULL, quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 999),
        units_added bigint NOT NULL CHECK (units_added >= quantity),
        base_price numeric(10,2) NOT NULL CHECK (base_price >= 0),
        position smallint NOT NULL CHECK (position >= 0),
        UNIQUE (user_id,line_key)
      );
      CREATE TABLE cart_imports (
        user_id integer NOT NULL REFERENCES carts(user_id), import_id uuid NOT NULL,
        PRIMARY KEY(user_id,import_id)
      );
      CREATE TABLE order_cart_lines (
        order_id integer NOT NULL REFERENCES orders(id), line_id uuid NOT NULL,
        units_end bigint NOT NULL CHECK (units_end > 0), quantity integer NOT NULL CHECK (quantity>0),
        PRIMARY KEY(order_id,line_id)
      );
      CREATE FUNCTION lock_order_cart() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.status='PAID' AND OLD.status<>'PAID' AND EXISTS (SELECT FROM order_cart_lines WHERE order_id=NEW.id) THEN
          PERFORM user_id FROM carts WHERE user_id=NEW."userId" FOR UPDATE;
        END IF;
        RETURN NEW;
      END $$;
      -- Lock the cart before settle_order_ingredients locks stock, matching checkout lock ordering.
      CREATE TRIGGER a_lock_order_cart BEFORE UPDATE OF status ON orders FOR EACH ROW EXECUTE FUNCTION lock_order_cart();
      CREATE FUNCTION finish_order_cart() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE item record; kept integer;
      BEGIN
        IF NEW.status <> 'PAID' OR OLD.status='PAID' OR NOT EXISTS (
          SELECT FROM order_cart_lines WHERE order_id=NEW.id) THEN RETURN NULL; END IF;
        FOR item IN SELECT c.id,c.quantity,c.units_added,l.units_end,l.quantity AS purchased
          FROM order_cart_lines l JOIN cart_items c ON c.id=l.line_id
          WHERE l.order_id=NEW.id AND c.user_id=NEW."userId" ORDER BY c.id FOR UPDATE OF c LOOP
          -- Units already removed by the customer or an earlier payment stay removed.
          kept := item.quantity-least(item.purchased,greatest(0,item.units_end-(item.units_added-item.quantity)));
          IF kept=0 THEN DELETE FROM cart_items WHERE id=item.id;
          ELSIF kept<item.quantity THEN UPDATE cart_items SET quantity=kept WHERE id=item.id; END IF;
        END LOOP;
        UPDATE carts SET revision=revision+1,updated_at=now(),last_request=NULL,last_fingerprint=NULL WHERE user_id=NEW."userId";
        RETURN NULL;
      END $$;
      CREATE TRIGGER finish_order_cart AFTER UPDATE OF status ON orders FOR EACH ROW EXECUTE FUNCTION finish_order_cart();
      CREATE INDEX cart_items_product ON cart_items(product_id);
    `);
  }
  down(): Promise<void> { throw new Error('Forward-only migration: preserve saved carts.'); }
}
