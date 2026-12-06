import type { MigrationInterface, QueryRunner } from 'typeorm';

export class StoreAudit1796517000000 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query(`
      CREATE TABLE admin_order_cancellations (
        order_id integer PRIMARY KEY REFERENCES orders(id),actor_id integer NOT NULL REFERENCES users(id),
        reason varchar(250) NOT NULL CHECK(length(btrim(reason))>0),cancelled_at timestamptz NOT NULL DEFAULT clock_timestamp()
      );
      CREATE INDEX orders_status_cursor ON orders(status,id DESC);
      CREATE INDEX order_history_cursor ON order_status_history(order_id,occurred_at,id);
      CREATE VIEW store_audit_events(source,event_key,action,subject,actor_id,order_id,occurred_at) AS
        SELECT 'ORDER',id::text,status,order_id::text,NULL::integer,order_id,occurred_at FROM order_status_history
        UNION ALL SELECT 'SERVICE',id::text,action,order_id::text,actor_id,order_id,occurred_at FROM store_order_actions
        UNION ALL SELECT 'CANCEL',order_id::text,'CANCELLED',order_id::text,actor_id,order_id,cancelled_at FROM customer_order_cancellations
        UNION ALL SELECT 'ADMIN_CANCEL',order_id::text,'CANCELLED',order_id::text,actor_id,order_id,cancelled_at FROM admin_order_cancellations
        UNION ALL SELECT 'PAYMENT',h.id::text,h.status,p.id::text,NULL,p."orderId",h.occurred_at
          FROM payment_status_history h JOIN payments p ON p.id=h.payment_id
        UNION ALL SELECT 'REFUND_REQUEST',r.id::text,'QUEUED',p.id::text,r.actor_id,p."orderId",r.created_at
          FROM store_refunds r JOIN payments p ON p.id=r.payment_id
        UNION ALL SELECT 'REFUND_RESULT',r.id::text,r.status,p.id::text,NULL,p."orderId",r.resolved_at
          FROM store_refunds r JOIN payments p ON p.id=r.payment_id WHERE r.resolved_at IS NOT NULL
        UNION ALL SELECT 'ROLE',id::text,previous_role||' → '||role,subject_id::text,actor_id,NULL,occurred_at FROM account_role_history
        UNION ALL SELECT 'PROFILE',id::text,'UPDATED',subject_id::text,actor_id,NULL,occurred_at FROM admin_profile_changes
        UNION ALL SELECT 'CATALOG',id::text,CASE WHEN before_value IS NULL THEN 'CREATED' WHEN after_value IS NULL THEN 'DELETED' ELSE 'UPDATED' END,
          entity||' #'||record_id,actor_id,NULL,created_at FROM catalog_changes
        UNION ALL SELECT 'INGREDIENT',id::text,CASE WHEN before_value IS NULL THEN 'CREATED' ELSE 'UPDATED' END,
          ingredient_id::text,actor_id,NULL,created_at FROM ingredient_changes
        UNION ALL SELECT 'STOCK',id::text,kind,ingredient_id::text,actor_id,order_id,created_at FROM ingredient_movements
        UNION ALL SELECT 'RECIPE',id::text,'PUBLISHED',coalesce(product_id::text||' / '||size,topping),author_id,NULL,created_at FROM recipe_versions
        UNION ALL SELECT 'SUPPLIER',id::text,CASE WHEN previous_value IS NULL THEN 'CREATED' ELSE 'UPDATED' END,
          supplier_id::text,actor_id,NULL,created_at FROM supplier_changes
        UNION ALL SELECT 'PROMOTION',code,'CREATED',code,created_by,NULL,created_at FROM promotions
        UNION ALL SELECT 'PROMOTION_END',code,'RETIRED',code,retired_by,NULL,retired_at FROM promotions WHERE retired_at IS NOT NULL
        UNION ALL SELECT 'POINTS',id::text,kind,user_id::text,actor_id,order_id,created_at FROM loyalty_entries
        UNION ALL SELECT 'POINT_RATE',id::text,'UPDATED',rate::text,actor_id,NULL,created_at FROM loyalty_rates;
    `);
  }
  down(): Promise<void> { throw new Error('Forward-only migration: preserve audit reporting interface.'); }
}
