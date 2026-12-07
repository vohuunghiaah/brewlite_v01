import type { MigrationInterface, QueryRunner } from 'typeorm';

export class OrderLifecycle1796515700000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE order_status_history (
        id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        order_id integer NOT NULL REFERENCES orders(id),
        previous_status varchar(20),
        status varchar(20) NOT NULL,
        reason varchar(40) NOT NULL,
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
      );
      CREATE INDEX order_history_timeline ON order_status_history(order_id,id);
      CREATE INDEX order_history_expired ON order_status_history(occurred_at DESC) WHERE status='EXPIRED';
      CREATE TABLE order_expiry_notices (
        event_id integer PRIMARY KEY REFERENCES order_status_history(id),
        recipient_id integer NOT NULL REFERENCES users(id),
        read_at timestamptz
      );
      CREATE INDEX unread_expiry_notices ON order_expiry_notices(recipient_id,event_id DESC) WHERE read_at IS NULL;

      CREATE FUNCTION record_order_transition() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE source_status text; event_id integer;
      BEGIN
        IF NOT NEW.ingredient_checkout THEN RETURN NULL; END IF;
        IF TG_OP = 'INSERT' THEN
          IF NEW.status <> 'PENDING' THEN
            RAISE EXCEPTION USING ERRCODE='BL004', MESSAGE='Đơn mới phải chờ thanh toán.';
          END IF;
        ELSE
          source_status := OLD.status;
          IF source_status = NEW.status THEN RETURN NULL; END IF;
          IF NOT (CASE source_status
            WHEN 'PENDING' THEN NEW.status IN ('PAID','PAYMENT_FAILED','EXPIRED','CANCELLED')
            WHEN 'PAYMENT_FAILED' THEN NEW.status IN ('PAID','EXPIRED','CANCELLED')
            WHEN 'PAID' THEN NEW.status IN ('PREPARING','CANCELLED')
            WHEN 'PREPARING' THEN NEW.status = 'READY'
            WHEN 'READY' THEN NEW.status = 'COMPLETED'
            ELSE false END)
            OR (NEW.status = 'EXPIRED' AND NEW.expires_at > clock_timestamp()) THEN
            RAISE EXCEPTION USING ERRCODE='BL004', MESSAGE='Chuyển trạng thái đơn hàng không hợp lệ.';
          END IF;
        END IF;
        INSERT INTO order_status_history(order_id,previous_status,status,reason)
        VALUES (NEW.id,source_status,NEW.status,CASE NEW.status
          WHEN 'PENDING' THEN 'ORDER_PLACED'
          WHEN 'EXPIRED' THEN 'PAYMENT_WINDOW_ELAPSED'
          WHEN 'PAID' THEN 'PAYMENT_CAPTURED'
          WHEN 'PAYMENT_FAILED' THEN 'PAYMENT_DECLINED'
          ELSE NEW.status END) RETURNING id INTO event_id;
        IF NEW.status='EXPIRED' AND NEW."userId" IS NOT NULL THEN
          INSERT INTO order_expiry_notices(event_id,recipient_id) VALUES(event_id,NEW."userId");
        END IF;
        RETURN NULL;
      END $$;
      CREATE TRIGGER record_order_transition AFTER INSERT OR UPDATE OF status ON orders
        FOR EACH ROW EXECUTE FUNCTION record_order_transition();
    `);
  }

  down(): Promise<void> {
    throw new Error('Forward-only migration: preserve order events and customer acknowledgements.');
  }
}
