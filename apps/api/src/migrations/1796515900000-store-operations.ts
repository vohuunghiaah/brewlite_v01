import type { MigrationInterface, QueryRunner } from 'typeorm';

export class StoreOperations1796515900000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      ALTER TABLE orders ADD COLUMN pickup_code varchar(10);
      CREATE FUNCTION assign_pickup_code() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.status IN ('PAID','PREPARING','READY') AND NEW.pickup_code IS NULL THEN
          NEW.pickup_code := upper(left(replace(gen_random_uuid()::text,'-',''),10));
        END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER assign_pickup_code BEFORE INSERT OR UPDATE OF status ON orders FOR EACH ROW EXECUTE FUNCTION assign_pickup_code();
      UPDATE orders SET pickup_code=upper(left(replace(gen_random_uuid()::text,'-',''),10))
        WHERE status IN ('PAID','PREPARING','READY') AND pickup_code IS NULL;
      CREATE INDEX store_queue ON orders(id) WHERE status IN ('PAID','PREPARING','READY');
      CREATE TABLE store_order_actions (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id integer NOT NULL REFERENCES orders(id),
        actor_id integer NOT NULL REFERENCES users(id), action varchar(20) NOT NULL CHECK (action IN
          ('ACCEPT','START','READY','HANDOVER','INCIDENT','PICKUP_REJECTED')),
        request_key uuid NOT NULL, note varchar(300), occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        UNIQUE(actor_id,request_key)
      );
      CREATE INDEX store_actions_order ON store_order_actions(order_id,id);
      CREATE UNIQUE INDEX store_step_once ON store_order_actions(order_id,action)
        WHERE action IN ('ACCEPT','START','READY','HANDOVER');
      CREATE TABLE account_role_history (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id integer NOT NULL REFERENCES users(id),
        subject_id integer NOT NULL REFERENCES users(id), previous_role varchar(12) NOT NULL,
        role varchar(12) NOT NULL, occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
      );
    `);
  }
  down(): Promise<void> {
    throw new Error('Forward-only migration: retain handover and access change history.');
  }
}
