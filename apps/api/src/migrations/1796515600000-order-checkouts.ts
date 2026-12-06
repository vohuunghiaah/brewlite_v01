import type {MigrationInterface,QueryRunner} from 'typeorm';

export class OrderCheckouts1796515600000 implements MigrationInterface {
  async up(db:QueryRunner) {
    await db.query(`
      CREATE TABLE checkout_sessions (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        user_id integer NOT NULL REFERENCES users(id),
        session_key uuid, fingerprint char(64) NOT NULL,
        order_id integer NOT NULL UNIQUE REFERENCES orders(id),
        response jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        UNIQUE(user_id,session_key), UNIQUE(user_id,id)
      );
      CREATE INDEX checkout_fingerprint ON checkout_sessions(user_id,fingerprint,created_at DESC);
      CREATE TABLE order_checkout_keys (
        user_id integer NOT NULL, request_key uuid NOT NULL, session_id bigint NOT NULL,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY(user_id,request_key),
        FOREIGN KEY(user_id,session_id) REFERENCES checkout_sessions(user_id,id)
      );
      CREATE INDEX checkout_key_rate ON order_checkout_keys(user_id,created_at);
      CREATE INDEX checkout_unpaid_user ON orders("userId",expires_at) WHERE status IN ('PENDING','PAYMENT_FAILED') AND ingredient_checkout;
    `);
  }
  down():Promise<void> { throw Error('Forward-only migration: preserve order checkout replay history.'); }
}
