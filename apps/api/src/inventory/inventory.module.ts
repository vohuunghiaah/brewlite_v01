import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminGuard } from '../auth/admin.guard';
import { SuppliersController } from './suppliers.controller';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';

import { AvailabilityController, RecipesController } from './recipes.controller';
import { RecipesService } from './recipes.service';

@Module({
  imports: [AuthModule],
  controllers: [InventoryController, RecipesController, AvailabilityController, SuppliersController],
  exports:[RecipesService],
  providers: [AdminGuard, InventoryService, RecipesService],
})
export class InventoryModule {}
