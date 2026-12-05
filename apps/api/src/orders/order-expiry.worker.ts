import { BeforeApplicationShutdown, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class OrderExpiryWorker implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(OrderExpiryWorker.name);
  private timer?: NodeJS.Timeout;
  private pending?: Promise<void>;
  private stopping = false;

  constructor(private readonly db: DataSource) {}

  onApplicationBootstrap() {
    this.tick();
    this.timer = setInterval(() => this.tick(), 5000);
    this.timer.unref();
  }

  async beforeApplicationShutdown() {
    this.stopping = true;
    clearInterval(this.timer);
    await this.pending;
  }

  // SKIP LOCKED divides work between instances. Each statement commits a bounded batch.
  async expireBatch() {
    const rows: {id:number}[] = await this.db.query(`WITH due AS (
      SELECT id FROM orders WHERE ingredient_checkout AND status IN ('PENDING','PAYMENT_FAILED')
        AND expires_at <= clock_timestamp() ORDER BY expires_at,id LIMIT 100 FOR UPDATE SKIP LOCKED
    ), expired AS (
      UPDATE orders SET status='EXPIRED' FROM due WHERE orders.id=due.id RETURNING orders.id
    ) SELECT id FROM expired`);
    return rows.length;
  }

  private tick() {
    if (this.stopping || this.pending) return;
    this.pending = this.drain().catch((error:Error) => {
      this.logger.error(`Expiry batch failed; retry on next interval: ${error.message}`);
    }).finally(() => { this.pending = undefined; });
  }

  private async drain() {
    let count: number;
    do {
      count = await this.expireBatch();
      if (count) this.logger.log(`Expired ${count} unpaid order(s)`);
    } while (!this.stopping && count === 100);
  }
}
