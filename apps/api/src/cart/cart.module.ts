import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { InventoryModule } from '../inventory/inventory.module';
import { PromotionsController } from './promotions.controller';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';

@Module({imports:[AuthModule,InventoryModule],controllers:[CartController, PromotionsController],providers:[CartService]})
export class CartModule {}
