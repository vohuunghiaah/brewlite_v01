import { BadRequestException, Body, ConflictException, Controller, Get, Header, HttpCode, Ip, NotFoundException, Param, ParseIntPipe, Post, Put, UseGuards } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { wellFormedString } from '../auth/dto/credentials.dto';
import { IsByteLength, IsEmail, IsInt, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { DataSource } from 'typeorm';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/auth.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RecoveryService } from './recovery.service';

class RecoveryEmail {
  @Transform(({value})=>wellFormedString(value)?.trim().toLowerCase()) @IsEmail() @MaxLength(254) email: string;
}
class ResetPassword {
  @Matches(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.[A-Za-z0-9_-]{43}$/) token: string;
  @Transform(({value})=>wellFormedString(value)) @IsString() @MinLength(6) @IsByteLength(6,72) password: string;
}
class Profile {
  @IsInt() @Min(0) @Max(2147483646) revision: number;
  @IsString() @MaxLength(100) name: string;
  @IsString() @Matches(/^(?:[+\d][\d ()-]{5,19})?$/) phone: string;
}

@Controller()
export class CustomerController {
  constructor(private readonly db: DataSource, private readonly recovery: RecoveryService) {}

  @Post('auth/forgot-password') @HttpCode(202)
  forgot(@Body() dto: RecoveryEmail, @Ip() ip: string) { return this.recovery.request(dto.email,ip); }

  @Post('auth/reset-password') @HttpCode(204)
  reset(@Body() dto: ResetPassword) {
    if (Buffer.from(dto.password,'utf8').toString('utf8')!==dto.password) throw new BadRequestException('Mật khẩu không hợp lệ.');
    return this.recovery.reset(dto.token,dto.password);
  }

  @Get('account/profile') @UseGuards(JwtAuthGuard) @Header('Cache-Control','private, no-store')
  async profile(@CurrentUser() user: AuthenticatedUser) {
    const [row]=await this.db.query('SELECT email,profile_name AS name,profile_phone AS phone,profile_revision AS revision FROM users WHERE id=$1',[user.id]);
    return row;
  }

  @Put('account/profile') @UseGuards(JwtAuthGuard)
  async update(@CurrentUser() user: AuthenticatedUser,@Body() profile: Profile) {
    const [row]=await this.db.query(`WITH saved AS (UPDATE users SET profile_name=$1,profile_phone=$2,
      profile_revision=profile_revision+1 WHERE id=$3 AND profile_revision=$4
      RETURNING email,profile_name AS name,profile_phone AS phone,profile_revision AS revision) SELECT * FROM saved`,
      [profile.name.trim(),profile.phone.trim(),user.id,profile.revision]);
    if (!row) throw new ConflictException('Hồ sơ đã thay đổi ở thiết bị khác. Vui lòng tải lại.');
    return row;
  }

  @Post('orders/:id/cancel') @HttpCode(200) @UseGuards(JwtAuthGuard)
  async cancel(@Param('id',ParseIntPipe) id: number,@CurrentUser() user: AuthenticatedUser) {
    if (id<1 || id>2147483647) throw new NotFoundException();
    return this.db.transaction(async tx=>{
      const [order]=await tx.query(`SELECT status,ingredient_checkout,expires_at<=clock_timestamp() AS expired
        FROM orders WHERE id=$1 AND "userId"=$2 FOR UPDATE`,[id,user.id]);
      if (!order) throw new NotFoundException('Không tìm thấy đơn.');
      if (order.status==='CANCELLED') return {status:order.status};
      if (!order.ingredient_checkout || !['PENDING','PAYMENT_FAILED'].includes(order.status)) throw new ConflictException('Đơn hiện không thể hủy.');
      const [payment]=await tx.query(`SELECT id FROM payments WHERE "orderId"=$1 AND status IN ('PENDING','SUCCESS','REFUND_PENDING') LIMIT 1`,[id]);
      if (payment) throw new ConflictException('Đơn đang thanh toán hoặc đối soát. Vui lòng kiểm tra lịch sử giao dịch.');
      const status=order.expired ? 'EXPIRED' : 'CANCELLED';
      await tx.query('UPDATE orders SET status=$1 WHERE id=$2',[status,id]);
      if (status==='CANCELLED') await tx.query('INSERT INTO customer_order_cancellations(order_id,actor_id) VALUES($1,$2)',[id,user.id]);
      return {status};
    });
  }
}
