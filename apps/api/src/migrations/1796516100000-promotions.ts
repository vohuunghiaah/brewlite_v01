import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Promotions1796516100000 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query(`
      CREATE TABLE promotions (
        code varchar(32) PRIMARY KEY CHECK (code ~ '^[A-Z0-9][A-Z0-9_-]{1,31}$'),
        percent integer NOT NULL CHECK (percent BETWEEN 1 AND 99),
        minimum integer NOT NULL CHECK (minimum >= 0),
        starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
        quota integer NOT NULL CHECK (quota > 0),
        per_customer integer NOT NULL CHECK (per_customer BETWEEN 1 AND quota),
        created_by integer NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
        retired_at timestamptz, retired_by integer REFERENCES users(id),
        CHECK ((retired_at IS NULL) = (retired_by IS NULL))
      );
      ALTER TABLE orders ADD COLUMN promotion_code varchar(32) REFERENCES promotions(code),
        ADD COLUMN discount_amount numeric(12,2) NOT NULL DEFAULT 0,
        ADD CONSTRAINT order_discount_valid CHECK ((promotion_code IS NULL AND discount_amount = 0)
          OR (promotion_code IS NOT NULL AND discount_amount > 0 AND "totalAmount" > 0));
      CREATE INDEX orders_promotion_usage ON orders(promotion_code, "userId")
        WHERE promotion_code IS NOT NULL AND status NOT IN ('EXPIRED','CANCELLED');
    `);
  }
  down(): Promise<void> { throw new Error('Forward-only migration: preserve historical prices.'); }
}
