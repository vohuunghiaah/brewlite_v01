import type { MigrationInterface, QueryRunner } from 'typeorm';

export class PaymentEvents1796515800000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE INDEX payments_merchant_reference ON payments("merchantReference");
      CREATE UNIQUE INDEX payments_new_merchant_reference ON payments("merchantReference")
        WHERE "merchantReference" ~ '^BL-REF-[0-9]+-[0-9a-f-]{36}$';
      CREATE TABLE payment_provider_events (
        provider varchar(30) NOT NULL, event_id uuid NOT NULL, payment_id integer NOT NULL REFERENCES payments(id),
        digest char(64) NOT NULL, outcome varchar(10) NOT NULL CHECK (outcome IN ('SUCCESS','FAILED')),
        received_at timestamptz NOT NULL DEFAULT clock_timestamp(), processed_at timestamptz,
        PRIMARY KEY (provider,event_id)
      );
      CREATE INDEX payment_event_attempt ON payment_provider_events(payment_id);
      CREATE TABLE payment_status_history (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, payment_id integer NOT NULL REFERENCES payments(id),
        previous_status varchar(30), status varchar(30) NOT NULL,
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
      );
      CREATE INDEX payment_history_attempt ON payment_status_history(payment_id,id);
      CREATE FUNCTION record_payment_status() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF TG_OP='UPDATE' AND OLD.status=NEW.status THEN RETURN NULL; END IF;
        INSERT INTO payment_status_history(payment_id,previous_status,status)
          VALUES(NEW.id,CASE WHEN TG_OP='UPDATE' THEN OLD.status END,NEW.status);
        RETURN NULL;
      END $$;
      CREATE TRIGGER record_payment_status AFTER INSERT OR UPDATE OF status ON payments
        FOR EACH ROW EXECUTE FUNCTION record_payment_status();
    `);
  }
  down(): Promise<void> {
    throw new Error('Forward-only migration: retain payment receipts and history.');
  }
}
