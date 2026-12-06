import {
  Controller, Get, Header, HttpCode, NotFoundException, Param, ParseIntPipe, Post, UseGuards,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

import { AdminGuard } from '../auth/admin.guard';
import type { AuthenticatedUser } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller()
@UseGuards(JwtAuthGuard)
export class OrderLifecycleController {
  constructor(private readonly db: DataSource) {}

  @Get('orders/:id/history')
  @Header('Cache-Control', 'private, no-store')
  async history(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser) {
    this.requirePositiveId(id);
    const [order] = await this.db.query(`
      SELECT coalesce(jsonb_agg(jsonb_build_object('status', h.status, 'previousStatus', h.previous_status,
        'reason', h.reason, 'occurredAt', h.occurred_at) ORDER BY h.id)
        FILTER (WHERE h.id IS NOT NULL), '[]') AS events
      FROM orders o LEFT JOIN order_status_history h ON h.order_id=o.id
      WHERE o.id=$1 AND o."userId"=$2 GROUP BY o.id`, [id, user.id]);
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng.');
    return order.events;
  }

  @Get('account/order-notices')
  @Header('Cache-Control', 'private, no-store')
  notices(@CurrentUser() user: AuthenticatedUser) {
    return this.db.query(`
      SELECT h.id,h.order_id AS "orderId",h.reason,h.occurred_at AS "occurredAt"
      FROM order_expiry_notices n JOIN order_status_history h ON h.id=n.event_id
      WHERE n.recipient_id=$1 AND n.read_at IS NULL ORDER BY n.event_id DESC LIMIT 25`, [user.id]);
  }

  @Post('account/order-notices/:id/read')
  @HttpCode(204)
  async markRead(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser) {
    this.requirePositiveId(id);
    const [notice] = await this.db.query(`WITH acknowledged AS (
      UPDATE order_expiry_notices SET read_at=coalesce(read_at,clock_timestamp())
      WHERE event_id=$1 AND recipient_id=$2 RETURNING event_id)
      SELECT event_id FROM acknowledged`, [id, user.id]);
    if (!notice) throw new NotFoundException('Không tìm thấy thông báo.');
  }

  private requirePositiveId(id: number) {
    if (id < 1 || id > 2147483647) throw new NotFoundException('Không tìm thấy bản ghi.');
  }

  @Get('operations/orders/expiry')
  @UseGuards(AdminGuard)
  @Header('Cache-Control', 'private, no-store')
  async expiryBacklog() {
    const [summary] = await this.db.query(`
      SELECT count(*)::int AS "pendingDue",
        coalesce(floor(extract(epoch FROM statement_timestamp()-min(expires_at))),0)::int AS "oldestLagSeconds",
        (SELECT max(occurred_at) FROM order_status_history WHERE status='EXPIRED') AS "lastExpiredAt"
      FROM orders WHERE ingredient_checkout AND status IN ('PENDING','PAYMENT_FAILED')
        AND expires_at<=statement_timestamp()`);
    return summary;
  }
}
