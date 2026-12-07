import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from '../auth/auth.module';
import { StoreOperationsController } from './store-operations.controller';
import { OrderLifecycleController } from './order-lifecycle.controller';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

import { Order } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { Product } from '../products/entities/product.entity';

import { OrderExpiryWorker } from './order-expiry.worker';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([
      Order,
      OrderItem,
      Product,
    ]),
  ],
  controllers: [OrdersController, OrderLifecycleController, StoreOperationsController],
  providers: [OrdersService, OrderExpiryWorker],
  exports: [OrdersService],
})
export class OrdersModule {}
