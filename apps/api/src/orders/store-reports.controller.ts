import { BadRequestException, Controller, Get, Header, Query, UseGuards } from '@nestjs/common';
import { IsDateString, Matches } from 'class-validator';
import { DataSource } from 'typeorm';
import { AdminGuard } from '../auth/admin.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

class ReportDates {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) from: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) to: string;
}
const period = `e.occurred_at >= ($1::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')
  AND e.occurred_at < (($2::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')`;

@Controller('store/reports')
@UseGuards(JwtAuthGuard, AdminGuard)
export class StoreReportsController {
  constructor(private readonly db:DataSource) {}

  @Get() @Header('Cache-Control','private, no-store')
  async report(@Query() dates:ReportDates) {
    const duration = (Date.parse(dates.to) - Date.parse(dates.from)) / 86400000;
    if (!Number.isFinite(duration) || duration < 0 || duration >= 366 || dates.from.startsWith('0000'))
      throw new BadRequestException('Chọn khoảng từ một đến 366 ngày.');
    const args = [dates.from,dates.to];
    return this.db.transaction('REPEATABLE READ', async tx => {
      const rows = await tx.query(`WITH events AS (
        SELECT e.*, (e.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day
        FROM report_payment_events e WHERE ${period}
      ), lines AS (
        SELECT e.id,round(sum(i.cost),2) AS cost,count(*) FILTER (WHERE i.cost IS NULL) AS missing
        FROM events e LEFT JOIN report_item_costs i ON e.order_id=i.order_id WHERE e.sale GROUP BY e.id
      )
      SELECT day::text AS day,coalesce(sum(received),0)::text AS received,coalesce(sum(refunded),0)::text AS refunded,
        coalesce(sum(sales),0)::text AS revenue,(count(*) FILTER (WHERE sale))::int AS orders,
        CASE WHEN coalesce(sum(missing),0)=0 THEN round(coalesce(sum(cost),0),2)::text END AS cost,
        CASE WHEN coalesce(sum(missing),0)=0 THEN round(coalesce(sum(sales),0)-coalesce(sum(cost),0),2)::text END AS profit,
        coalesce(sum(missing),0)::int AS "missingCostLines"
      FROM events LEFT JOIN lines USING(id) GROUP BY GROUPING SETS ((day),()) ORDER BY day NULLS FIRST`,args);
      const bestSellers = await tx.query(`SELECT i."productId" AS "productId",
        (array_agg(i."productName" ORDER BY e.occurred_at DESC,i.id DESC))[1] AS name,sum(i.quantity)::text AS quantity
        FROM report_payment_events e JOIN order_items i ON i."orderId"=e.order_id
        WHERE e.sale AND ${period} GROUP BY i."productId" ORDER BY sum(i.quantity) DESC,i."productId" LIMIT 10`,args);
      const stock = await tx.query(`SELECT id,name,unit,on_hand AS "onHand",reserved,saleable_ingredient(ingredients) AS available,low_stock AS threshold,
        saleable_ingredient(ingredients)<=low_stock AS low,active FROM ingredients ORDER BY name,id`);
      const [coverage] = await tx.query(`SELECT count(*)::int AS "untrackedPayments" FROM payments p
        WHERE p.status IN ('SUCCESS','REFUND_PENDING','REFUNDED') AND
          NOT EXISTS (SELECT FROM payment_status_history h WHERE h.payment_id=p.id AND h.status IN ('SUCCESS','REFUND_PENDING','REFUNDED') AND
            (h.previous_status IS NULL OR h.previous_status IN ('FAILED','PENDING')))`);
      const [{asOf}] = await tx.query('SELECT transaction_timestamp() AS "asOf"');
      return {from:dates.from,to:dates.to,timezone:'Asia/Ho_Chi_Minh',asOf,totals:rows[0],daily:rows.slice(1),bestSellers,stock,...coverage};
    });
  }
}
