import { BadRequestException, Body, ConflictException, Controller, DefaultValuePipe, ForbiddenException, Get, Header, HttpCode, NotFoundException, Post, Query, UseGuards } from '@nestjs/common';
import { IsEmail, IsInt, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import { AdminGuard } from '../auth/admin.guard';
import type { AuthenticatedUser } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CartService } from './cart.service';
import { pricePoints } from './loyalty-pricing';

class PointsQuote {
  @IsInt() @Min(1) @Max(1000000) points:number;
  @IsInt() @Min(0) @Max(2147483647) cartRevision:number;
}
class SetRate {
  @IsInt() @Min(0) @Max(1000000) rate:number;
  @IsInt() @Min(0) @Max(2147483647) revision:number;
}
class AdjustPoints {
  @IsEmail() @MaxLength(254) email:string;
  @IsInt() @Min(-1000000) @Max(1000000) points:number;
  @IsString() @MaxLength(250) reason:string;
  @IsUUID('4') requestId:string;
}
const settings = `SELECT coalesce(max(id),0) AS revision,coalesce((SELECT rate FROM loyalty_rates ORDER BY id DESC LIMIT 1),0) AS rate FROM loyalty_rates`;

@Controller('loyalty')
@UseGuards(JwtAuthGuard)
export class LoyaltyController {
  constructor(private readonly db:DataSource,private readonly carts:CartService) {}

  @Get() @Header('Cache-Control','private, no-store')
  wallet(@CurrentUser() user:AuthenticatedUser,@Query('before',new DefaultValuePipe('9223372036854775807')) before:string) {
    if (!/^[1-9]\d{0,18}$/.test(before) || BigInt(before)>9223372036854775807n) throw new BadRequestException();
    return this.db.transaction('REPEATABLE READ',async tx=>{
      const [policy]=await tx.query(settings);
      const [wallet]=await tx.query('SELECT balance::text FROM loyalty_wallets WHERE user_id=$1',[user.id]);
      const items=await tx.query(`SELECT id,kind,points,order_id AS "orderId",reason,created_at AS "createdAt" FROM loyalty_entries
        WHERE user_id=$1 AND id<$2 ORDER BY id DESC LIMIT 31`,[user.id,before]);
      return {...policy,balance:wallet?.balance ?? '0',entries:items.slice(0,30),next:items.length>30?items[29].id:null};
    });
  }

  @Post('quote') @HttpCode(200)
  quote(@CurrentUser() user:AuthenticatedUser,@Body() dto:PointsQuote) {
    return this.db.transaction('REPEATABLE READ',async tx=>{
      const cart=await this.carts.read(tx,user.id);
      if (!cart.items.length || cart.revision!==dto.cartRevision || cart.warnings.length)
        throw new ConflictException(cart.warnings[0] ?? 'Kiểm tra lại giỏ hàng.');
      const subtotal=cart.items.reduce((sum,item)=>sum+Math.round(item.subtotal*100),0);
      return {...await pricePoints(tx,user.id,dto.points,subtotal),cartRevision:cart.revision};
    });
  }

  private async requireAdmin(tx:EntityManager,id:number) {
    const [actor]=await tx.query('SELECT role FROM users WHERE id=$1 FOR SHARE',[id]);
    if(actor?.role!=='ADMIN') throw new ForbiddenException();
  }

  @Post('rate') @UseGuards(AdminGuard) @HttpCode(200)
  setRate(@CurrentUser() user:AuthenticatedUser,@Body() dto:SetRate) {
    return this.db.transaction(async tx=>{
      await this.requireAdmin(tx,user.id);
      await tx.query('SELECT pg_advisory_xact_lock(17965163,1)');
      const [current]=await tx.query(settings);
      if (current.revision!==dto.revision) throw new ConflictException('Tỷ lệ đã đổi. Vui lòng tải lại.');
      if (current.rate===dto.rate) return current;
      const [result]=await tx.query('INSERT INTO loyalty_rates(rate,actor_id) VALUES($1,$2) RETURNING id AS revision,rate',[dto.rate,user.id]);
      return result;
    });
  }

  @Post('adjust') @UseGuards(AdminGuard) @HttpCode(200)
  adjust(@CurrentUser() actor:AuthenticatedUser,@Body() dto:AdjustPoints) {
    const reason=dto.reason.trim();
    if (!dto.points || !reason) throw new BadRequestException('Nhập số điểm khác 0 và lý do.');
    return this.db.transaction(async tx=>{
      await this.requireAdmin(tx,actor.id);
      const [user]=await tx.query('SELECT id FROM users WHERE email=$1',[dto.email.toLowerCase()]);
      if (!user) throw new NotFoundException('Không tìm thấy tài khoản.');
      const [entry]=await tx.query(`INSERT INTO loyalty_entries(user_id,kind,points,actor_id,reason,request_id) VALUES($1,'ADJUST',$2,$3,$4,$5)
        ON CONFLICT(actor_id,request_id) DO NOTHING RETURNING id`,[user.id,dto.points,actor.id,reason,dto.requestId]);
      if (entry) return entry;
      const [prior]=await tx.query('SELECT id,user_id,points,reason FROM loyalty_entries WHERE actor_id=$1 AND request_id=$2',[actor.id,dto.requestId]);
      if (prior?.user_id!==user.id || prior.points!==dto.points || prior.reason!==reason) throw new ConflictException('Mã yêu cầu đã dùng cho điều chỉnh khác.');
      return {id:prior.id};
    }).catch((error:unknown)=>{
      if (error instanceof QueryFailedError && error.driverError.code==='BL005') throw new ConflictException('Số điểm khả dụng không đủ.');
      throw error;
    });
  }
}
