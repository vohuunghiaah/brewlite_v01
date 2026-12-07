import type { MigrationInterface, QueryRunner } from 'typeorm';

export class RecipeVersions1796515300000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE recipe_versions (
        id serial PRIMARY KEY,
        product_id integer REFERENCES products(id) ON DELETE RESTRICT,
        size varchar(6) CHECK (size IN ('SMALL','MEDIUM','LARGE')),
        topping varchar(100),
        version integer NOT NULL CHECK (version > 0),
        author_id integer NOT NULL REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT now(),
        CHECK ((product_id IS NOT NULL AND size IS NOT NULL AND topping IS NULL)
            OR (product_id IS NULL AND size IS NULL AND topping IS NOT NULL AND btrim(topping) <> '')),
        UNIQUE NULLS NOT DISTINCT (product_id, size, topping, version)
      );
      CREATE TABLE recipe_items (
        recipe_id integer NOT NULL REFERENCES recipe_versions(id) ON DELETE RESTRICT,
        ingredient_id integer NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
        quantity numeric(15,3) NOT NULL CHECK (quantity > 0),
        PRIMARY KEY (recipe_id, ingredient_id)
      );
      CREATE INDEX recipe_items_ingredient ON recipe_items(ingredient_id);
      -- Historical rows predate recipes. A NULL value records that provenance.
      ALTER TABLE order_items ADD COLUMN recipe_snapshot jsonb;
      CREATE FUNCTION capture_order_recipe() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        WITH requested AS (
          SELECT NEW."productId" AS pid, NEW.size AS size, NULL::text AS topping
          UNION ALL SELECT NULL,NULL,t FROM jsonb_array_elements_text(NEW.toppings) t
        ), chosen AS (
          SELECT component.*, recipe.id, recipe.version FROM requested component
          LEFT JOIN LATERAL (SELECT id,version FROM recipe_versions r
            WHERE r.product_id IS NOT DISTINCT FROM component.pid AND r.size IS NOT DISTINCT FROM component.size
              AND r.topping IS NOT DISTINCT FROM component.topping
            ORDER BY version DESC LIMIT 1) recipe ON true
        ) SELECT jsonb_build_object('complete',bool_and(c.id IS NOT NULL),'components',
            jsonb_agg(jsonb_build_object('recipeId',c.id,'version',c.version,'productId',c.pid,
              'size',c.size,'topping',c.topping,'ingredients',coalesce((
              SELECT jsonb_agg(jsonb_build_object('ingredientId',i.id,'name',i.name,'unit',i.unit,
                'perServing',l.quantity::text,'unitCost',i.unit_cost::text) ORDER BY i.id)
              FROM recipe_items l JOIN ingredients i ON i.id=l.ingredient_id WHERE l.recipe_id=c.id
            ),'[]'::jsonb)) ORDER BY c.pid NULLS LAST,c.topping))
          INTO NEW.recipe_snapshot FROM chosen c;
        RETURN NEW;
      END $$;
      CREATE TRIGGER order_item_capture_recipe BEFORE INSERT ON order_items
        FOR EACH ROW EXECUTE FUNCTION capture_order_recipe();
    `);
  }

  down(): Promise<void> {
    throw new Error('Forward-only migration: retained recipe versions preserve historical composition.');
  }
}
