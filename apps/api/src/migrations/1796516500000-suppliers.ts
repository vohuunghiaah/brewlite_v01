import type { MigrationInterface,QueryRunner } from 'typeorm';
export class Suppliers1796516500000 implements MigrationInterface {
  async up(db:QueryRunner) {
    await db.query(`
      CREATE TABLE suppliers (
        id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,code varchar(36) NOT NULL UNIQUE CHECK(code ~ '^[A-Z0-9][A-Z0-9_-]{0,35}$'),
        name varchar(150) NOT NULL CHECK(length(btrim(name))>0),contact varchar(180) NOT NULL DEFAULT '',
        active boolean NOT NULL DEFAULT true,revision integer NOT NULL DEFAULT 0 CHECK(revision>=0)
      );
      CREATE TABLE supplier_changes (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,supplier_id integer NOT NULL REFERENCES suppliers(id),
        actor_id integer NOT NULL REFERENCES users(id),previous_value jsonb,new_value jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
      );
      ALTER TABLE ingredient_movements ADD COLUMN supplier_id integer REFERENCES suppliers(id),ADD COLUMN supplier_name varchar(150),
        ADD COLUMN invoice_reference varchar(80),ADD CONSTRAINT receipt_supplier CHECK (
          (supplier_id IS NULL AND supplier_name IS NULL AND invoice_reference IS NULL)
          OR (supplier_id IS NOT NULL AND supplier_name IS NOT NULL AND kind='RECEIPT'));
      CREATE INDEX receipt_supplier_history ON ingredient_movements(supplier_id,id DESC) WHERE supplier_id IS NOT NULL;
    `);
  }
  down():Promise<void>{throw new Error('Forward-only migration: preserve receipt provenance.');}
}
