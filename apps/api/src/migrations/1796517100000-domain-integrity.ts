import type {MigrationInterface,QueryRunner} from 'typeorm';

// A failed migration must leave historical accounting records available for operator review.
export class DomainIntegrity1796517100000 implements MigrationInterface {
  async up(db:QueryRunner) {
    await db.query(`
      ALTER TABLE products ADD CONSTRAINT product_price_range CHECK(price BETWEEN 0 AND 99999999.99),
        ADD CONSTRAINT product_stock_version CHECK(stock>=0 AND version>=1);
      ALTER TABLE orders ADD CONSTRAINT order_total_range CHECK("totalAmount" BETWEEN 0 AND 9999999999.99 AND refunded_amount<="totalAmount"),
        ADD CONSTRAINT order_status_domain CHECK(status IN ('PENDING','PAYMENT_FAILED','PAID','PREPARING','READY','COMPLETED','CANCELLED','EXPIRED'));
      ALTER TABLE order_items ADD CONSTRAINT order_line_amount CHECK(quantity>0 AND "unitPrice" BETWEEN 0 AND 9999999999.99
        AND subtotal BETWEEN 0 AND 9999999999.99 AND subtotal=quantity*"unitPrice"),
        ADD CONSTRAINT order_line_variant CHECK(size IN ('SMALL','MEDIUM','LARGE') AND jsonb_typeof(toppings)='array'),
        ADD CONSTRAINT order_line_parent CHECK("orderId" IS NOT NULL);
      ALTER TABLE payments ADD CONSTRAINT payment_amount_range CHECK(amount BETWEEN 0.01 AND 9999999999.99),
        ADD CONSTRAINT payment_state_domain CHECK(status IN ('PENDING','SUCCESS','FAILED','REFUND_PENDING','REFUNDED')),
        ADD CONSTRAINT payment_method_domain CHECK(method IN ('MOMO','VIETQR','CARD'));
      CREATE INDEX order_lines_by_order ON order_items("orderId",id);
      CREATE INDEX order_lines_by_product ON order_items("productId");
    `);
  }
  down():Promise<void> {throw new Error('Forward-only migration: preserve validated business constraints.');}
}
