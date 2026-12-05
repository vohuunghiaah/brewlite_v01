import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { queryDb, verifyLiveDatabase } from './env-safety.mjs';

// Synthetic recipes exist only inside isolated acceptance databases.
export function stockTestProduct(productId, portions, topping = false) {
  assert.match(verifyLiveDatabase(), /^brewlite_v01_.*_test$/);
  for (const n of [productId, portions]) assert.ok(Number.isSafeInteger(n) && n > 0);
  const suffix = randomUUID();
  const number = statement => Number.parseInt(queryDb(statement),10);
  const user = number(`INSERT INTO users(email,"passwordHash",role) VALUES('fixture-${suffix}@example.invalid','fixture','ADMIN') RETURNING id`);
  const ing = number(`INSERT INTO ingredients(name,unit,on_hand,unit_cost) VALUES('Fixture ${suffix}','piece',${portions},1) RETURNING id`);
  for (const size of ['SMALL','MEDIUM','LARGE']) {
    const version = number(`INSERT INTO recipe_versions(product_id,size,version,author_id)
      SELECT ${productId},'${size}',coalesce(max(version),0)+1,${user} FROM recipe_versions
      WHERE product_id=${productId} AND size='${size}' RETURNING id`);
    queryDb(`INSERT INTO recipe_items VALUES(${version},${ing},1)`);
  }
  if (topping) {
    const extra = number(`INSERT INTO ingredients(name,unit,on_hand,unit_cost) VALUES('Extra ${suffix}','piece',100,1) RETURNING id`);
    const v = number(`INSERT INTO recipe_versions(topping,version,author_id)
      SELECT 'Kem cheese',coalesce(max(version),0)+1,${user} FROM recipe_versions WHERE topping='Kem cheese' RETURNING id`);
    queryDb(`INSERT INTO recipe_items VALUES(${v},${extra},1)`);
  }
  return ing;
}
