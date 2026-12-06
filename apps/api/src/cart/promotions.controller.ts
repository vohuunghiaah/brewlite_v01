import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Header, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { IsInt, IsISO8601, Matches, Max, Min } from 'class-validator';
import { DataSource, EntityManager } from 'typeorm';
import { AdminGuard } from '../auth/admin.guard';
import type { AuthenticatedUser } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CartService } from './cart.service';
import { pricePromotion } from './promotion-pricing';

class Code {
  @Matches(/^[A-Za-z0-9][A-Za-z0-9_-]{1,31}$/) code: string;
}
class Quote extends Code {
  @IsInt() @Min(0) @Max(2147483647) cartRevision: number;
}
class Campaign extends Code {
  @IsInt() @Min(1) @Max(99) percent: number;
  @IsInt() @Min(0) @Max(2147483647) minimum: number;
  @IsISO8601({strict:true}) @Matches(/(Z|[+-]\d\d:\d\d)$/) startsAt: string;
  @IsISO8601({strict:true}) @Matches(/(Z|[+-]\d\d:\d\d)$/) endsAt: string;
  @IsInt() @Min(1) @Max(2147483647) quota: number;
  @IsInt() @Min(1) @Max(2147483647) perCustomer: number;
}

@Controller('promotions')
@UseGuards(JwtAuthGuard)
export class PromotionsController {
  constructor(private readonly db: DataSource, private readonly carts: CartService) {}

  @Post('quote') @HttpCode(200)
  quote(@CurrentUser() user: AuthenticatedUser, @Body() dto: Quote) {
    return this.db.transaction('REPEATABLE READ', async tx => {
      const cart = await this.carts.read(tx, user.id);
      if (cart.revision !== dto.cartRevision || !cart.items.length || cart.warnings.length)
        throw new ConflictException(cart.warnings[0] ?? 'Giỏ hàng đã thay đổi hoặc chưa có món.');
      const subtotal = cart.items.reduce((sum, item) => sum + Math.round(item.subtotal * 100), 0);
      return { ...await pricePromotion(tx,dto.code.toUpperCase(),user.id,subtotal,false), cartRevision: cart.revision };
    });
  }

  @Get() @UseGuards(AdminGuard) @Header('Cache-Control','private, no-store')
  list() {
    return this.db.query(`SELECT p.*, (SELECT count(*)::int FROM orders o WHERE o.promotion_code=p.code
      AND o.status NOT IN ('EXPIRED','CANCELLED')) AS used FROM promotions p ORDER BY created_at DESC,code`);
  }

  private async requireAdmin(tx: EntityManager, id: number) {
    const [actor] = await tx.query('SELECT role FROM users WHERE id=$1 FOR SHARE',[id]);
    if (actor?.role !== 'ADMIN') throw new ForbiddenException();
  }

  @Post() @UseGuards(AdminGuard)
  create(@CurrentUser() actor: AuthenticatedUser, @Body() dto: Campaign) {
    if (Date.parse(dto.endsAt) <= Date.parse(dto.startsAt) || dto.perCustomer > dto.quota)
      throw new BadRequestException('Kiểm tra thời gian và giới hạn lượt dùng.');
    return this.db.transaction(async tx => {
      await this.requireAdmin(tx,actor.id);
      const [campaign] = await tx.query(`INSERT INTO promotions(code,percent,minimum,starts_at,ends_at,quota,per_customer,created_by)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING RETURNING code`,
        [dto.code.toUpperCase(),dto.percent,dto.minimum,dto.startsAt,dto.endsAt,dto.quota,dto.perCustomer,actor.id]);
      if (!campaign) throw new ConflictException('Mã ưu đãi đã tồn tại.');
      return campaign;
    });
  }

  @Post(':code/retire') @UseGuards(AdminGuard) @HttpCode(200)
  retire(@CurrentUser() actor: AuthenticatedUser, @Param() params: Code) {
    return this.db.transaction(async tx => {
      await this.requireAdmin(tx,actor.id);
      const rows = await tx.query(`UPDATE promotions SET retired_at=clock_timestamp(),retired_by=$2
        WHERE code=$1 AND retired_at IS NULL RETURNING code`,[params.code.toUpperCase(),actor.id]);
      if (!rows[1]) throw new ConflictException('Mã đã dừng hoặc không tồn tại.');
      return {code:params.code.toUpperCase()};
    });
  }
}
