import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException, Body, ConflictException, Controller, Headers, HttpCode, HttpException,
  NotFoundException, Post, Req, ServiceUnavailableException, UnauthorizedException,
} from '@nestjs/common';
import { IsIn, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { DataSource } from 'typeorm';
import { sandboxEnabled } from './payment-provider';
import { PaymentsService } from './payments.service';

class SandboxEvent {
  @IsUUID('4') eventId: string;
  @IsString() @MaxLength(100) merchantReference: string;
  @IsString() @MaxLength(100) transactionId: string;
  @Matches(/^(0|[1-9]\d{0,9})\.\d{2}$/) amount: string;
  @IsIn(['VND']) currency: 'VND';
  @IsIn(['SUCCESS','FAILED']) status: 'SUCCESS' | 'FAILED';
}

@Controller('payments/webhooks/sandbox')
export class SandboxWebhookController {
  constructor(private readonly db: DataSource, private readonly payments: PaymentsService) {}

  @Post()
  @HttpCode(200)
  async receive(@Req() req: RawBodyRequest<Request>, @Body() event: SandboxEvent,
    @Headers('x-brewlite-timestamp') timestamp?: string, @Headers('x-brewlite-signature') signature?: string) {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!sandboxEnabled() || !secret || Buffer.byteLength(secret) < 32) {
      throw new ServiceUnavailableException('Webhook sandbox chưa được cấu hình.');
    }
    if (!req.rawBody || !timestamp || !/^\d{10}$/.test(timestamp) || Math.abs(Date.now()/1000 - Number(timestamp)) > 300 ||
        !signature || !/^[a-f0-9]{64}$/.test(signature)) throw new UnauthorizedException();
    const expected = createHmac('sha256',secret).update(timestamp + '.').update(req.rawBody).digest();
    if (!timingSafeEqual(expected,Buffer.from(signature,'hex'))) throw new UnauthorizedException();

    const digest = createHash('sha256').update(JSON.stringify([
      event.merchantReference,event.transactionId,event.status,event.amount,event.currency,
    ])).digest('hex');
    // The provider receipt and its sandbox ledger entry commit together. Settlement only starts after commit.
    const attempt = await this.db.transaction(async tx => {
      const matches = await tx.query(`
        SELECT p.id,p."userId",p."idempotencyKey",g.status,
          (g."transactionId"=$2 AND p.amount=$3::numeric AND g.amount=p.amount AND g.method=p.method) AS matches
        FROM payments p JOIN mock_gateway_transactions g ON g."merchantReference"=p."merchantReference"
        WHERE p."merchantReference"=$1 FOR UPDATE OF g`, [event.merchantReference,event.transactionId,event.amount]);
      if (!matches.length) throw new NotFoundException('Không tìm thấy giao dịch sandbox.');
      if (matches.length !== 1 || !matches[0].matches) throw new BadRequestException('Thông tin giao dịch không khớp.');
      const payment = matches[0];
      await tx.query(`INSERT INTO payment_provider_events(provider,event_id,payment_id,digest,outcome)
        VALUES ('sandbox',$1,$2,$3,$4) ON CONFLICT DO NOTHING`, [event.eventId,payment.id,digest,event.status]);
      const [receipt] = await tx.query(`SELECT digest,processed_at FROM payment_provider_events
        WHERE provider='sandbox' AND event_id=$1`, [event.eventId]);
      if (receipt.digest !== digest) throw new ConflictException('Mã sự kiện đã gắn với nội dung khác.');
      if (payment.status !== 'PENDING' && payment.status !== event.status) {
        throw new ConflictException('Kết quả cuối của giao dịch đã được ghi.');
      }
      if (payment.status === 'PENDING') await tx.query(`UPDATE mock_gateway_transactions SET status=$2
        WHERE "merchantReference"=$1`, [event.merchantReference,event.status]);
      return { key:payment.idempotencyKey, owner:payment.userId, processed:!!receipt.processed_at };
    });

    if (!attempt.processed) {
      try {
        await this.payments.reconcilePayment(attempt.key,attempt.owner);
      } catch (error) {
        // A late charge is acknowledged after its refund has been recorded for recovery.
        const body = error instanceof HttpException ? error.getResponse() : null;
        if (!body || typeof body !== 'object' || !('status' in body) ||
            !['REFUND_PENDING','REFUNDED'].includes(String(body.status))) throw error;
      }
      await this.db.query(`UPDATE payment_provider_events SET processed_at=coalesce(processed_at,clock_timestamp())
        WHERE provider='sandbox' AND event_id=$1`, [event.eventId]);
    }
    return { received:true };
  }
}
