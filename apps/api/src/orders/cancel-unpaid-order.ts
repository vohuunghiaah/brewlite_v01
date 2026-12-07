import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';

type Actor = {kind:'customer';id:number} | {kind:'admin';id:number;reason:string};

export function cancelUnpaidOrder(db: DataSource, id: number, actor: Actor) {
  if (id<1 || id>2147483647) throw new NotFoundException();
  return db.transaction(async tx=>{
    if (actor.kind==='admin') {
      const [user]=await tx.query('SELECT role FROM users WHERE id=$1 FOR SHARE',[actor.id]);
      if (user?.role!=='ADMIN') throw new ForbiddenException();
    }
    const [order]=await tx.query(`SELECT status,ingredient_checkout,expires_at<=clock_timestamp() AS expired
      FROM orders WHERE id=$1 AND ($2::integer IS NULL OR "userId"=$2) FOR UPDATE`,[id,actor.kind==='customer' ? actor.id : null]);
    if (!order) throw new NotFoundException('Không tìm thấy đơn.');
    if (order.status==='CANCELLED') return {status:order.status};
    if (!order.ingredient_checkout || !['PENDING','PAYMENT_FAILED'].includes(order.status)) throw new ConflictException('Đơn hiện không thể hủy.');
    const [payment]=await tx.query(`SELECT id FROM payments WHERE "orderId"=$1 AND status IN ('PENDING','SUCCESS','REFUND_PENDING') LIMIT 1`,[id]);
    if (payment) throw new ConflictException('Đơn đang thanh toán hoặc đối soát. Vui lòng kiểm tra lịch sử giao dịch.');
    const status=order.expired ? 'EXPIRED' : 'CANCELLED';
    await tx.query('UPDATE orders SET status=$1 WHERE id=$2',[status,id]);
    if (status==='CANCELLED') {
      if (actor.kind==='admin') await tx.query('INSERT INTO admin_order_cancellations(order_id,actor_id,reason) VALUES($1,$2,$3)',[id,actor.id,actor.reason]);
      else await tx.query('INSERT INTO customer_order_cancellations(order_id,actor_id) VALUES($1,$2)',[id,actor.id]);
    }
    return {status};
  });
}
