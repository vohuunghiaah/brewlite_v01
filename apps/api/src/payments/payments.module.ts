import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Order } from '../orders/entities/order.entity';
import { Product } from '../products/entities/product.entity';
import { Payment } from './entities/payment.entity';
import { PAYMENT_PROVIDER } from './payment-provider';
import { MockPaymentGateway } from './mock-payment-gateway.service';
import { SandboxWebhookController } from './sandbox-webhook.controller';
import { StoreTransactionsController } from './store-transactions.controller';
import { StoreRefundsService } from './store-refunds.service';
import { PaymentsController } from './payments.controller';
import { PaymentsRecoveryWorker } from './payments-recovery.worker';
import { PaymentsService } from './payments.service';

@Module({
  imports: [TypeOrmModule.forFeature([Payment, Order, Product])],
  controllers: [PaymentsController, SandboxWebhookController, StoreTransactionsController],
  providers: [PaymentsService, MockPaymentGateway, { provide: PAYMENT_PROVIDER, useExisting: MockPaymentGateway }, PaymentsRecoveryWorker, StoreRefundsService],
  exports: [PaymentsService, MockPaymentGateway, PaymentsRecoveryWorker],
})
export class PaymentsModule {}
