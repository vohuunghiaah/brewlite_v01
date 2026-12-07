import {
  BadRequestException,
  Controller, Header, Headers,
  Get,
  Post,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';

import type { AuthenticatedUser } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
  ) {}

  // GET /orders
  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.findAll(user.id);
  }

  // GET /orders/me (SRS §2 FR-11, UC-06 - must precede :id to avoid ParseIntPipe capturing 'me')
  @Get('me')
  findMyOrders(@CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.findAll(user.id);
  }

  // GET /orders/:id
  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (id < 1 || id > 2_147_483_647) {
      throw new BadRequestException('ID đơn hàng không hợp lệ');
    }
    return this.ordersService.findOne(id, user.id);
  }

  @Get('checkouts/:key') @Header('Cache-Control','private, no-store')
  resume(@Param('key') key:string,@CurrentUser() user:AuthenticatedUser) {
    return this.ordersService.resumeCheckout(this.validateKey(key),user.id);
  }

  private validateKey(value?:string) {
    if (!value || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
      throw new BadRequestException('Idempotency-Key phải là UUID v4 cho lần checkout.');
    }
    return value.toLowerCase();
  }

  // POST /orders
  @Post()
  create(
    @Body() createOrderDto: CreateOrderDto,
    @Headers('idempotency-key') key:string | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ordersService.create(createOrderDto, user.id, this.validateKey(key));
  }
}
