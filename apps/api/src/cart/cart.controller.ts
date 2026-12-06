import { Body, Controller, Get, Header, Put, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/auth.service';
import { CartService } from './cart.service';
import { ReplaceCartDto } from './cart.dto';

@Controller('cart')
@UseGuards(JwtAuthGuard)
export class CartController {
  constructor(private readonly carts: CartService) {}

  @Get() @Header('Cache-Control','private, no-store')
  get(@CurrentUser() user: AuthenticatedUser) { return this.carts.get(user.id); }

  @Put() @Header('Cache-Control','private, no-store')
  replace(@CurrentUser() user: AuthenticatedUser,@Body() dto: ReplaceCartDto) {
    return this.carts.replace(user.id,dto);
  }
}
