import type { MigrationInterface, QueryRunner } from 'typeorm';

export class IngredientLedger1796515200000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      ALTER TABLE users ADD COLUMN role varchar(12) NOT NULL DEFAULT 'CUSTOMER'
        CHECK (role IN ('CUSTOMER', 'STAFF', 'ADMIN'));

      CREATE TABLE ingredients (
        id serial PRIMARY KEY,
        name varchar(120) NOT NULL CHECK (btrim(name) <> ''),
        unit varchar(5) NOT NULL CHECK (unit IN ('g','ml','piece')),
        active boolean NOT NULL DEFAULT true,
        on_hand numeric(18,3) NOT NULL DEFAULT 0,
        reserved numeric(18,3) NOT NULL DEFAULT 0,
        low_stock numeric(18,3) NOT NULL DEFAULT 0 CHECK (low_stock >= 0),
        unit_cost numeric(26,6) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
        CHECK (on_hand >= reserved AND reserved >= 0),
        CHECK (unit <> 'piece' OR (trunc(on_hand) = on_hand AND trunc(reserved) = reserved AND trunc(low_stock) = low_stock))
      );
      CREATE UNIQUE INDEX ingredient_name_unique ON ingredients (lower(btrim(name)));

      CREATE TABLE ingredient_movements (
        id bigserial PRIMARY KEY,
        ingredient_id integer NOT NULL REFERENCES ingredients(id),
        actor_id integer NOT NULL REFERENCES users(id),
        request_id uuid NOT NULL,
        kind varchar(12) NOT NULL CHECK (kind IN ('RECEIPT','ISSUE','WASTE','COUNT')),
        input_unit varchar(5) NOT NULL CHECK (input_unit IN ('g','kg','ml','l','piece')),
        input_quantity numeric(18,3) NOT NULL CHECK (input_quantity >= 0),
        receipt_cost numeric(18,2) CHECK (receipt_cost >= 0),
        delta numeric(18,3) NOT NULL,
        balance numeric(18,3) NOT NULL CHECK (balance >= 0),
        unit_cost_after numeric(26,6) NOT NULL CHECK (unit_cost_after >= 0),
        reason varchar(250) NOT NULL CHECK (btrim(reason) <> ''),
        created_at timestamptz NOT NULL DEFAULT now(),
        CHECK ((kind = 'RECEIPT') = (receipt_cost IS NOT NULL)),
        UNIQUE (ingredient_id, actor_id, request_id)
      );
      CREATE INDEX ingredient_movements_history ON ingredient_movements (ingredient_id, id DESC);

      CREATE TABLE ingredient_changes (
        id bigserial PRIMARY KEY,
        ingredient_id integer NOT NULL REFERENCES ingredients(id),
        actor_id integer NOT NULL REFERENCES users(id),
        before_value jsonb,
        after_value jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `);
  }

  down(): Promise<void> {
    throw new Error('Forward-only migration: preserve recorded inventory and account roles.');
  }
}
