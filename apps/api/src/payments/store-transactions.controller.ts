import { BadRequestException, Body, Controller, Get, Header, HttpCode, Param, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { DataSource } from 'typeorm';
import { AdminGuard } from '../auth/admin.guard';
import type { AuthenticatedUser } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { StoreRefundsService } from './store-refunds.service';

class Refund {
  @IsUUID('4') requestId:string;
  @IsString() @MaxLength(250) reason:string;
}
class Page {
  @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(2147483647) before?:number;
  @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(2147483647) orderId?:number;
}
@Controller('store/transactions')
@UseGuards(JwtAuthGuard,AdminGuard)
export class StoreTransactionsController {
  constructor(private readonly db:DataSource,private readonly refunds:StoreRefundsService) {}

  @Get() @Header('Cache-Control','private, no-store')
  async list(@Query() page:Page) {
    const items=await this.db.query(`SELECT p.id,p."orderId",p.status,p.method,p.amount,p."createdAt",o.status AS "orderStatus",
      r.id AS "refundId",r.status AS "refundStatus",r.reason AS "refundReason",r.actor_id AS "refundActorId",
      r.created_at AS "requestedAt",r.resolved_at AS "resolvedAt"
      FROM payments p JOIN orders o ON o.id=p."orderId" LEFT JOIN LATERAL
        (SELECT * FROM store_refunds WHERE payment_id=p.id ORDER BY id DESC LIMIT 1) r ON true
      WHERE ($1::int IS NULL OR p.id<$1) AND ($2::int IS NULL OR p."orderId"=$2) ORDER BY p.id DESC LIMIT 31`,[page.before ?? null,page.orderId ?? null]);
    return {items:items.slice(0,30),next:items.length>30?items[29].id:null};
  }

  @Post(':id/refund') @HttpCode(200)
  refund(@Param('id',ParseIntPipe) id:number,@CurrentUser() user:AuthenticatedUser,@Body() dto:Refund) {
    if (id<1 || id>2147483647) throw new BadRequestException();
    return this.refunds.request(id,user.id,dto.requestId,dto.reason);
  }
}
