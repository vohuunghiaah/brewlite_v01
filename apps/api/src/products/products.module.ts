
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from '../auth/auth.module';
import { AdminGuard } from '../auth/admin.guard';
import { CatalogController, MenuOptionsController } from './catalog.controller';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { ProductsSeedService } from './products-seed.service';

import { Product } from './entities/product.entity';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([Product]),
  ],

  controllers: [
    ProductsController,
    CatalogController,
    MenuOptionsController,
  ],

  providers: [
    AdminGuard,
    ProductsService,
    ProductsSeedService,
  ],

  exports: [
    ProductsService,
  ],
})
export class ProductsModule {}
