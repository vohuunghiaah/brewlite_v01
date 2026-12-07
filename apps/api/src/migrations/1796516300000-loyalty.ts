import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Loyalty1796516300000 implements MigrationInterface {
  async up(db:QueryRunner) {
    await db.query(`
      CREATE TABLE loyalty_rates (
        id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, rate integer NOT NULL CHECK (rate BETWEEN 0 AND 1000000),
        actor_id integer NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT clock_timestamp()
      );
      ALTER TABLE orders ADD COLUMN points_spent integer NOT NULL DEFAULT 0 CHECK (points_spent >= 0),
        ADD COLUMN point_rate integer NOT NULL DEFAULT 0 CHECK (point_rate BETWEEN 0 AND 1000000),
        ADD CONSTRAINT order_point_redemption CHECK ((points_spent=0 AND point_rate=0)
          OR (points_spent>0 AND point_rate>0 AND promotion_code IS NULL AND "totalAmount">0));
      CREATE TABLE loyalty_entries (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,user_id integer NOT NULL REFERENCES users(id),
        order_id integer REFERENCES orders(id),kind varchar(10) NOT NULL CHECK (kind IN ('EARN','REDEEM','RETURN','REVERSE','ADJUST')),
        points integer NOT NULL CHECK (points<>0),actor_id integer REFERENCES users(id),reason varchar(250),request_id uuid,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CHECK ((kind='ADJUST' AND actor_id IS NOT NULL AND request_id IS NOT NULL AND length(btrim(reason))>0 AND reason IS NOT NULL AND order_id IS NULL)
          OR (kind<>'ADJUST' AND order_id IS NOT NULL AND actor_id IS NULL AND request_id IS NULL)),
        CHECK (kind='ADJUST' OR ((kind IN ('EARN','RETURN')) = (points>0))),
        UNIQUE(order_id,kind), UNIQUE(actor_id,request_id)
      );
      CREATE INDEX loyalty_account_entries ON loyalty_entries(user_id,id DESC);
      CREATE TABLE loyalty_wallets (user_id integer PRIMARY KEY REFERENCES users(id),balance bigint NOT NULL);
      CREATE FUNCTION apply_loyalty_entry() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE after_balance bigint;
      BEGIN
        INSERT INTO loyalty_wallets(user_id,balance) VALUES(NEW.user_id,NEW.points)
          ON CONFLICT(user_id) DO UPDATE SET balance=loyalty_wallets.balance+excluded.balance RETURNING balance INTO after_balance;
        IF after_balance<0 AND NEW.points<0 AND NEW.kind IN ('REDEEM','ADJUST') THEN
          RAISE EXCEPTION USING ERRCODE='BL005',MESSAGE='Số điểm khả dụng không đủ.';
        END IF;
        RETURN NULL;
      END $$;
      CREATE TRIGGER apply_loyalty_entry AFTER INSERT ON loyalty_entries FOR EACH ROW EXECUTE FUNCTION apply_loyalty_entry();
      CREATE FUNCTION keep_loyalty_history() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'Sổ điểm chỉ cho phép ghi bút toán mới.'; END $$;
      CREATE TRIGGER keep_loyalty_history BEFORE UPDATE OR DELETE ON loyalty_entries FOR EACH ROW EXECUTE FUNCTION keep_loyalty_history();
      CREATE FUNCTION record_spent_points() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.points_spent=0 THEN RETURN NULL; END IF;
        IF TG_OP='INSERT' THEN
          INSERT INTO loyalty_entries(user_id,order_id,kind,points) VALUES(NEW."userId",NEW.id,'REDEEM',-NEW.points_spent);
        ELSIF NEW.status IN ('CANCELLED','EXPIRED') THEN
          INSERT INTO loyalty_entries(user_id,order_id,kind,points) VALUES(NEW."userId",NEW.id,'RETURN',NEW.points_spent)
            ON CONFLICT(order_id,kind) DO NOTHING;
        END IF;
        RETURN NULL;
      END $$;
      CREATE TRIGGER record_spent_points AFTER INSERT OR UPDATE OF status ON orders FOR EACH ROW EXECUTE FUNCTION record_spent_points();
      CREATE FUNCTION record_paid_points() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE prior loyalty_entries%ROWTYPE; target orders%ROWTYPE; earn integer;
      BEGIN
        IF NEW.status NOT IN ('SUCCESS','REFUNDED') OR (TG_OP='UPDATE' AND OLD.status=NEW.status) THEN RETURN NULL; END IF;
        SELECT * INTO target FROM orders WHERE id=NEW."orderId";
        IF target."userId" IS NULL THEN RETURN NULL; END IF;
        IF NEW.status='SUCCESS' AND target.status IN ('PAID','PREPARING','READY','COMPLETED') THEN
          earn := floor(NEW.amount/10000);
          IF earn>0 THEN INSERT INTO loyalty_entries(user_id,order_id,kind,points) VALUES(target."userId",target.id,'EARN',earn)
            ON CONFLICT(order_id,kind) DO NOTHING; END IF;
        ELSIF NEW.status='REFUNDED' AND NOT EXISTS(SELECT FROM payments WHERE "orderId"=target.id AND status='SUCCESS') THEN
          SELECT * INTO prior FROM loyalty_entries WHERE order_id=target.id AND kind='EARN';
          IF FOUND THEN INSERT INTO loyalty_entries(user_id,order_id,kind,points) VALUES(prior.user_id,target.id,'REVERSE',-prior.points)
            ON CONFLICT(order_id,kind) DO NOTHING; END IF;
          IF target.points_spent>0 AND (prior.id IS NOT NULL OR target.status IN ('EXPIRED','CANCELLED')) THEN INSERT INTO loyalty_entries(user_id,order_id,kind,points) VALUES(target."userId",target.id,'RETURN',target.points_spent)
            ON CONFLICT(order_id,kind) DO NOTHING; END IF;
        END IF;
        RETURN NULL;
      END $$;
      CREATE TRIGGER record_paid_points AFTER INSERT OR UPDATE OF status ON payments FOR EACH ROW EXECUTE FUNCTION record_paid_points();
      INSERT INTO loyalty_entries(user_id,order_id,kind,points)
        SELECT o."userId",o.id,'EARN',floor(o."totalAmount"/10000)::int FROM orders o
        WHERE o."userId" IS NOT NULL AND o."totalAmount">=10000 AND o.status IN ('PAID','PREPARING','READY','COMPLETED')
          AND EXISTS(SELECT FROM payments p WHERE p."orderId"=o.id AND p.status='SUCCESS' AND p.amount=o."totalAmount");
    `);
  }
  down():Promise<void> {throw new Error('Forward-only migration: preserve the points ledger.');}
}
