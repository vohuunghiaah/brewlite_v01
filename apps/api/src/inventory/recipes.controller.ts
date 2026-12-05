import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AdminGuard } from '../auth/admin.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/auth.service';
import { AvailabilityDto, PublishRecipeDto, RecipePreviewDto } from './recipes.dto';
import { TOPPING_PRICES } from '../products/customization';
import { RecipesService } from './recipes.service';

@Controller('products')
export class AvailabilityController {
  constructor(private readonly recipes: RecipesService) {}

  @Post('availability')
  @HttpCode(200)
  availability(@Body() dto: AvailabilityDto) { return this.recipes.availability(dto); }
}

@Controller('inventory/recipes')
@UseGuards(JwtAuthGuard, AdminGuard)
export class RecipesController {
  constructor(private readonly recipes: RecipesService) {}

  @Get()
  list() { return this.recipes.list(); }

  @Get('toppings')
  toppings() { return Object.keys(TOPPING_PRICES); }

  @Post()
  publish(@Body() dto: PublishRecipeDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.recipes.publish(dto, actor.id);
  }

  @Post('preview')
  preview(@Body() dto: RecipePreviewDto) { return this.recipes.preview(dto); }
}
