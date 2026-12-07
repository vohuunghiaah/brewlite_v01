import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ProductsModule } from './products/products.module';
import { OrdersModule } from './orders/orders.module';
import { CustomerModule } from './customer/customer.module';
import { AuthModule } from './auth/auth.module';
import { PaymentsModule } from './payments/payments.module';
import { databaseOptions } from './database';
import { CartModule } from './cart/cart.module';
import { InventoryModule } from './inventory/inventory.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    // Đọc biến môi trường từ file .env ở thư mục gốc
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '../../.env.v01.local',
    }),

    // Cấu hình kết nối PostgreSQL
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: () => ({
        ...databaseOptions(),
        autoLoadEntities: true,
        migrationsRun: true,
        retryAttempts: 5,
        retryDelay: 3000,
      }),
    }),

    CustomerModule,
    CartModule,
    InventoryModule,
    ProductsModule,
    AuthModule,
    OrdersModule,
    PaymentsModule,
  ],

  controllers: [AppController, HealthController],

  providers: [AppService],
})
export class AppModule {}
