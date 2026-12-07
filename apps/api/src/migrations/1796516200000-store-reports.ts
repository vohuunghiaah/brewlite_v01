import type { MigrationInterface, QueryRunner } from 'typeorm';

export class StoreReports1796516200000 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query(`
      CREATE INDEX payment_events_report_time ON payment_status_history(occurred_at,payment_id)
        WHERE status IN ('SUCCESS','REFUND_PENDING','REFUNDED');
      CREATE VIEW report_payment_events AS
        SELECT h.id,h.occurred_at,p."orderId" AS order_id,
          CASE WHEN h.status IN ('SUCCESS','REFUND_PENDING') AND NOT earlier.captured THEN p.amount ELSE 0 END AS received,
          CASE WHEN h.status='REFUNDED' THEN p.amount ELSE 0 END AS refunded,
          CASE WHEN h.status='SUCCESS' THEN p.amount
               WHEN h.status='REFUNDED' AND earlier.sold THEN -p.amount ELSE 0 END AS sales,
          h.status='SUCCESS' AS sale
        FROM payment_status_history h JOIN payments p ON p.id=h.payment_id
        CROSS JOIN LATERAL (SELECT
          EXISTS (SELECT FROM payment_status_history e WHERE e.payment_id=h.payment_id AND e.id<h.id
            AND e.status IN ('SUCCESS','REFUND_PENDING')) OR coalesce(h.previous_status IN ('SUCCESS','REFUND_PENDING'),false) AS captured,
          EXISTS (SELECT FROM payment_status_history e WHERE e.payment_id=h.payment_id AND e.id<h.id AND e.status='SUCCESS')
            OR EXISTS (SELECT FROM payment_status_history e WHERE e.payment_id=h.payment_id AND e.id<=h.id AND e.previous_status='SUCCESS') AS sold
        ) earlier
        WHERE h.status IN ('SUCCESS','REFUND_PENDING','REFUNDED');
      CREATE VIEW report_item_costs AS
        SELECT i.id,i."orderId" AS order_id,i."productId" AS product_id,i."productName" AS name,i.quantity,
          CASE WHEN (i.recipe_snapshot->>'complete')::boolean THEN (
            SELECT sum((n->>'perServing')::numeric*(n->>'unitCost')::numeric*i.quantity)
            FROM jsonb_array_elements(i.recipe_snapshot->'components') c
            CROSS JOIN LATERAL jsonb_array_elements(c->'ingredients') n
          ) END AS cost
        FROM order_items i;
    `);
  }
  async down(db:QueryRunner) {
    await db.query('DROP VIEW report_item_costs,report_payment_events; DROP INDEX payment_events_report_time');
  }
}
