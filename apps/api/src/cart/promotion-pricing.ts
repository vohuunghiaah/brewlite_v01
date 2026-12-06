import { ConflictException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';

// Checkout holds the campaign row until its order and stock reservations commit.
export async function pricePromotion(tx: EntityManager, code: string, userId: number, subtotalCents: number, reserve: boolean) {
  const [campaign] = await tx.query(`SELECT percent, minimum, quota, per_customer FROM promotions
    WHERE code=$1 ${reserve ? 'FOR UPDATE' : ''}`, [code]);
  if (!campaign) throw new ConflictException('Mã ưu đãi không hợp lệ.');
  const [window] = await tx.query(`SELECT retired_at IS NULL AND starts_at <= clock_timestamp()
    AND ends_at > clock_timestamp() AS active FROM promotions WHERE code=$1`, [code]);
  if (!window.active) throw new ConflictException('Mã ưu đãi chưa mở hoặc đã kết thúc.');
  if (subtotalCents < campaign.minimum * 100) throw new ConflictException('Giỏ hàng chưa đạt giá trị tối thiểu của mã.');
  const [usage] = await tx.query(`SELECT count(*)::int AS total,
    (count(*) FILTER (WHERE "userId"=$2))::int AS personal FROM orders
    WHERE promotion_code=$1 AND status NOT IN ('EXPIRED','CANCELLED')`, [code,userId]);
  if (usage.total >= campaign.quota || usage.personal >= campaign.per_customer)
    throw new ConflictException('Mã ưu đãi đã hết lượt sử dụng.');
  // Round the discount down to whole VND. Keep the underlying catalogue precision.
  const discountCents = Math.floor(subtotalCents * campaign.percent / 10000) * 100;
  if (!discountCents) throw new ConflictException('Giá trị giỏ hàng quá thấp để áp dụng mã.');
  return { code, subtotalCents, discountCents, netCents: subtotalCents - discountCents };
}
