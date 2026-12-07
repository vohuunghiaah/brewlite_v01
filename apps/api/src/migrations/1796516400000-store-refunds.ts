import type { MigrationInterface, QueryRunner } from 'typeorm';
export class StoreRefunds1796516400000 implements MigrationInterface {
  async up(db:QueryRunner) {
    await db.query(`
      ALTER TABLE orders ADD COLUMN refunded_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK(refunded_amount>=0);
      CREATE TABLE store_refunds (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, payment_id integer NOT NULL REFERENCES payments(id),
        actor_id integer NOT NULL REFERENCES users(id), request_id uuid NOT NULL, reason varchar(250) NOT NULL CHECK(length(btrim(reason))>0),
        amount numeric(12,2) NOT NULL CHECK(amount>0),status varchar(10) NOT NULL DEFAULT 'QUEUED' CHECK(status IN ('QUEUED','CONFIRMED','DECLINED')),
        provider_key uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),refund_reference text,created_at timestamptz NOT NULL DEFAULT now(),resolved_at timestamptz,
        next_check_at timestamptz NOT NULL DEFAULT now(),UNIQUE(actor_id,request_id)
      );
      CREATE UNIQUE INDEX store_refunds_one_active ON store_refunds(payment_id) WHERE status IN ('QUEUED','CONFIRMED');
      CREATE INDEX store_refunds_pending ON store_refunds(next_check_at,id) WHERE status='QUEUED';
    `);
  }
  down():Promise<void> {throw new Error('Forward-only migration: preserve refund approvals.');}
}
