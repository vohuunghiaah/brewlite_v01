import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { InventoryService } from './inventory.service';
import { CreateIngredientDto, RecordMovementDto, UpdateIngredientDto } from './inventory.dto';
import { AdminGuard } from '../auth/admin.guard';

@Controller('inventory/ingredients')
@UseGuards(JwtAuthGuard, AdminGuard)
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get()
  list() { return this.inventory.list(); }

  @Post()
  create(@Body() dto: CreateIngredientDto, @CurrentUser() user: AuthenticatedUser) {
    return this.inventory.create(dto, user.id);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateIngredientDto, @CurrentUser() user: AuthenticatedUser) {
    return this.inventory.update(id, dto, user.id);
  }

  @Get(':id/lots')
  lots(@Param('id',ParseIntPipe) id:number) {return this.inventory.lots(id);}

  @Get(':id/movements')
  history(@Param('id', ParseIntPipe) id: number) { return this.inventory.history(id); }

  @Post(':id/movements')
  record(@Param('id', ParseIntPipe) id: number, @Body() dto: RecordMovementDto, @CurrentUser() user: AuthenticatedUser) {
    return this.inventory.record(id, dto, user.id);
  }
}
