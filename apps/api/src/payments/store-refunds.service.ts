import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import type { BeforeApplicationShutdown, OnApplicationBootstrap } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PAYMENT_PROVIDER, sandboxEnabled } from './payment-provider';
import type { PaymentProvider } from './payment-provider';

type State='QUEUED'|'CONFIRMED'|'DECLINED';
@Injectable()
export class StoreRefundsService implements OnApplicationBootstrap,BeforeApplicationShutdown {
  private timer?:NodeJS.Timeout;
  private active?:Promise<void>;
  private readonly logger=new Logger(StoreRefundsService.name);
  constructor(private readonly db:DataSource,@Inject(PAYMENT_PROVIDER) private readonly provider:PaymentProvider) {}

  onApplicationBootstrap() {
    if (!sandboxEnabled()) return;
    const tick=()=>{this.active ??= this.recover().catch(()=>this.logger.error('Chưa đối soát được yêu cầu hoàn tiền.')).finally(()=>{this.active=undefined;});};
    tick();
    const ms=Number(process.env.PAYMENTS_RECOVERY_INTERVAL_MS ?? 30000);
    if(process.env.NODE_ENV!=='test' && ms>0) this.timer=setInterval(tick,ms);
  }
  async beforeApplicationShutdown() {clearInterval(this.timer);await this.active;}

  async request(paymentId:number,actorId:number,requestId:string,rawReason:string) {
    if(!sandboxEnabled()) throw new ServiceUnavailableException('Cửa hàng chưa bật cổng hoàn tiền.');
    const reason=rawReason.trim();
    if (!reason) throw new BadRequestException('Vui lòng nhập lý do hoàn tiền.');
    const id=await this.db.transaction(async tx=>{
      // Match the store action lock order: actor, order, payment.
      const [actor]=await tx.query('SELECT role FROM users WHERE id=$1 FOR NO KEY UPDATE',[actorId]);
      if (actor?.role!=='ADMIN') throw new ForbiddenException();
      const [prior]=await tx.query('SELECT id,payment_id,reason FROM store_refunds WHERE actor_id=$1 AND request_id=$2',[actorId,requestId]);
      if (prior) {
        if (prior.payment_id!==paymentId || prior.reason!==reason) throw new ConflictException('Mã yêu cầu đã dùng cho thao tác khác.');
        return prior.id;
      }
      const [order]=await tx.query(`SELECT o.id,o.status FROM orders o JOIN payments p ON p."orderId"=o.id WHERE p.id=$1 FOR UPDATE OF o`,[paymentId]);
      if (!order) throw new NotFoundException('Không tìm thấy giao dịch.');
      const [payment]=await tx.query('SELECT status,amount,"merchantReference" FROM payments WHERE id=$1 FOR UPDATE',[paymentId]);
      if (!['PAID','COMPLETED'].includes(order.status) || payment.status!=='SUCCESS' || !payment.merchantReference)
        throw new ConflictException('Có thể hoàn khoản thanh toán thành công trước khi pha hoặc sau khi đã giao.');
      const [created]=await tx.query(`INSERT INTO store_refunds(payment_id,actor_id,request_id,reason,amount)
        VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id`,[paymentId,actorId,requestId,reason,payment.amount]);
      if (!created) throw new ConflictException('Giao dịch đã có yêu cầu hoàn tiền.');
      return created.id;
    });
    return this.settle(id);
  }

  private async settle(id:string) {
    const [request]=await this.db.query(`SELECT r.id,r.provider_key,r.payment_id,r.status,r.amount,p."orderId",p."merchantReference"
      FROM store_refunds r JOIN payments p ON p.id=r.payment_id WHERE r.id=$1`,[id]);
    if (request.status!=='QUEUED') return {id,status:request.status as State};
    await this.db.query("UPDATE store_refunds SET next_check_at=clock_timestamp()+interval '30 seconds' WHERE id=$1 AND status='QUEUED'",[id]);
    let result;
    try {
      result=await this.provider.refund({merchantReference:request.merchantReference,amount:Number(request.amount),refundKey:'store-refund-'+request.provider_key});
    } catch {this.logger.warn('Cổng hoàn tiền chưa trả kết quả cho yêu cầu '+id);return {id,status:'QUEUED'};}
    if(result.status==='PENDING') return {id,status:'QUEUED'};
    return this.db.transaction(async tx=>{
      const [order]=await tx.query('SELECT id,status FROM orders WHERE id=$1 FOR UPDATE',[request.orderId]);
      await tx.query('SELECT id FROM payments WHERE id=$1 FOR UPDATE',[request.payment_id]);
      const [current]=await tx.query('SELECT status FROM store_refunds WHERE id=$1 FOR UPDATE',[id]);
      if (current.status!=='QUEUED') return {id,status:current.status as State};
      const status:State=result.status==='SUCCESS'?'CONFIRMED':'DECLINED';
      if(status==='CONFIRMED') {
        await tx.query(`UPDATE orders SET refunded_amount=$2,status=CASE WHEN status='PAID' THEN 'CANCELLED' ELSE status END WHERE id=$1`,[order.id,request.amount]);
        await tx.query("UPDATE payments SET status='REFUNDED' WHERE id=$1",[request.payment_id]);
      }
      await tx.query('UPDATE store_refunds SET status=$2,resolved_at=clock_timestamp(),refund_reference=$3 WHERE id=$1',[id,status,result.refundTransactionId || null]);
      return {id,status};
    });
  }

  private async recover() {
    const pending=await this.db.query("SELECT id FROM store_refunds WHERE status='QUEUED' AND next_check_at<=clock_timestamp() ORDER BY next_check_at,id LIMIT 25");
    for(const row of pending) await this.settle(row.id);
  }
}
