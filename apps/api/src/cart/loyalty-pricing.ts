import { ConflictException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';

export async function pricePoints(tx:EntityManager,userId:number,points:number,subtotalCents:number) {
  const [row] = await tx.query(`SELECT coalesce((SELECT rate FROM loyalty_rates ORDER BY id DESC LIMIT 1),0) AS rate,
    coalesce((SELECT balance FROM loyalty_wallets WHERE user_id=$1),0) AS balance`,[userId]);
  if (!row.rate) throw new ConflictException('Cửa hàng chưa mở đổi điểm.');
  if (points>Number(row.balance)) throw new ConflictException('Số điểm khả dụng không đủ.');
  const discountCents=points*row.rate*100;
  if (!Number.isSafeInteger(discountCents) || discountCents>=subtotalCents) throw new ConflictException('Sau khi đổi điểm, đơn phải còn số tiền cần thanh toán.');
  return {points,rate:row.rate,discountCents,subtotalCents,netCents:subtotalCents-discountCents};
}
