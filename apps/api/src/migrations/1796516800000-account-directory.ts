import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AccountDirectory1796516800000 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query(`
      CREATE INDEX accounts_by_role ON users(role,id);
      CREATE INDEX role_history_by_subject ON account_role_history(subject_id,id DESC);
      CREATE TABLE admin_profile_changes (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        subject_id integer NOT NULL REFERENCES users(id), actor_id integer NOT NULL REFERENCES users(id),
        revision integer NOT NULL, name_changed boolean NOT NULL, phone_changed boolean NOT NULL,
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        UNIQUE (subject_id,revision), CHECK (name_changed OR phone_changed)
      );
    `);
  }
  down(): Promise<void> { throw new Error('Forward-only migration: preserve account change history.'); }
}
