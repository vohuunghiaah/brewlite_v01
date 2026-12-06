import { ConflictException, HttpException, HttpStatus } from '@nestjs/common';
import {createHash} from 'node:crypto';
import type {EntityManager} from 'typeorm';
import type {CreateOrderDto} from './dto/create-order.dto';
import {Order} from './entities/order.entity';
import {ProductSize} from './entities/order-item.entity';

function fingerprint(dto:CreateOrderDto) {
  const items=dto.items.map(item=>[item.productId,item.size ?? ProductSize.SMALL,[...(item.toppings ?? [])].sort(),
    item.quantity,item.note?.trim() ?? '']);
  return createHash('sha256').update(JSON.stringify([dto.customerName,dto.customerPhone,dto.note ?? '',
    dto.cartRevision ?? null,items,...(dto.promotion ? [[dto.promotion.code,dto.promotion.netCents]] : []),
    ...(dto.reward ? [['points',dto.reward.points,dto.reward.netCents]] : [])])).digest('hex');
}

export async function submitCheckout(tx:EntityManager,userId:number,key:string,dto:CreateOrderDto,create:()=>Promise<Order>):Promise<Order> {
  const hash=fingerprint(dto);
  // Serialize new checkout sessions for this account. No gateway or network call runs inside this transaction.
  await tx.query('SELECT id FROM users WHERE id=$1 FOR NO KEY UPDATE',[userId]);
  const [prior] = await tx.query(`SELECT s.fingerprint,s.response,s.session_key FROM order_checkout_keys k
    JOIN checkout_sessions s ON s.id=k.session_id AND s.user_id=k.user_id
    WHERE k.user_id=$1 AND k.request_key=$2`,[userId,key]);
  if (prior) {
    if (prior.fingerprint!==hash || prior.session_key!==(dto.checkoutSessionId?.toLowerCase() ?? null))
      throw new ConflictException('Idempotency-Key đã gắn với một nội dung checkout khác.');
    return prior.response;
  }
  const [{recent}] = await tx.query(`SELECT count(*)::int AS recent FROM order_checkout_keys
    WHERE user_id=$1 AND created_at>clock_timestamp()-interval '1 minute'`,[userId]);
  if (recent>=20) throw new HttpException('Bạn đã gửi nhiều lần đặt hàng. Vui lòng thử lại sau một phút.',HttpStatus.TOO_MANY_REQUESTS);
  const [session]=dto.checkoutSessionId
    ? await tx.query('SELECT id,response,fingerprint FROM checkout_sessions WHERE user_id=$1 AND session_key=$2',[userId,dto.checkoutSessionId])
    : await tx.query(`SELECT s.id,s.response,s.fingerprint FROM checkout_sessions s JOIN orders o ON o.id=s.order_id
        WHERE s.user_id=$1 AND s.session_key IS NULL AND s.fingerprint=$2 AND o.status IN ('PENDING','PAYMENT_FAILED')
        AND o.expires_at>clock_timestamp() ORDER BY s.id DESC LIMIT 1`,[userId,hash]);
  if (session && session.fingerprint!==hash) throw new ConflictException('Phiên checkout đã được dùng với nội dung khác.');
  let completion=session;
  if (!completion) {
    const [{open}] = await tx.query(`SELECT count(*)::int AS open FROM orders WHERE "userId"=$1
      AND ingredient_checkout AND status IN ('PENDING','PAYMENT_FAILED') AND expires_at>clock_timestamp()`,[userId]);
    if (open>=3) throw new ConflictException('Bạn có 3 đơn đang chờ thanh toán. Hãy hoàn tất một đơn hoặc chờ hết hạn.');
    const order=await create();
    [completion]=await tx.query(`INSERT INTO checkout_sessions(user_id,session_key,fingerprint,order_id,response)
      VALUES($1,$2,$3,$4,$5::jsonb) RETURNING id,response`,[userId,dto.checkoutSessionId ?? null,hash,order.id,JSON.stringify(order)]);
  }
  await tx.query('INSERT INTO order_checkout_keys(user_id,request_key,session_id) VALUES($1,$2,$3)',[userId,key,completion.id]);
  return completion.response;
}
