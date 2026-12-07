import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CustomerAccount1796516000000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      ALTER TABLE users ADD COLUMN session_version integer NOT NULL DEFAULT 0 CHECK(session_version>=0),
        ADD COLUMN profile_name varchar(100) NOT NULL DEFAULT '', ADD COLUMN profile_phone varchar(20) NOT NULL DEFAULT '',
        ADD COLUMN profile_revision integer NOT NULL DEFAULT 0 CHECK(profile_revision>=0);
      CREATE TABLE password_reset_requests (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id integer NOT NULL REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL DEFAULT now()+interval '20 minutes',
        consumed_at timestamptz, delivered_at timestamptz, attempts integer NOT NULL DEFAULT 0,
        next_attempt timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX password_reset_owner ON password_reset_requests(user_id,created_at DESC);
      CREATE INDEX password_reset_delivery ON password_reset_requests(next_attempt)
        WHERE consumed_at IS NULL AND delivered_at IS NULL AND attempts<5;
      CREATE TABLE recovery_request_limits (
        bucket char(64) PRIMARY KEY, attempts integer NOT NULL, window_start timestamptz NOT NULL
      );
      CREATE TABLE customer_order_cancellations (
        order_id integer PRIMARY KEY REFERENCES orders(id), actor_id integer NOT NULL REFERENCES users(id),
        cancelled_at timestamptz NOT NULL DEFAULT clock_timestamp()
      );
    `);
  }
  down(): Promise<void> {
    throw new Error('Forward-only migration: preserve account recovery and cancellation evidence.');
  }
}
