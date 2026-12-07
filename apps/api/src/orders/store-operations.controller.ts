import {
  BadRequestException, Body, CanActivate, ConflictException, Controller, DefaultValuePipe,
  ExecutionContext, ForbiddenException, Get, Header, HttpCode, Injectable, NotFoundException,
  Param, ParseIntPipe, Post, Query, UseGuards,
} from '@nestjs/common';
import { IsEmail, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { DataSource } from 'typeorm';
import { AdminGuard } from '../auth/admin.guard';
import type { AuthenticatedUser } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Injectable()
class StoreStaffGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const { user } = context.switchToHttp().getRequest<{ user: AuthenticatedUser }>();
    return user.role === 'STAFF' || user.role === 'ADMIN';
  }
}

const steps = {
  ACCEPT: { from: 'PAID', to: 'PAID' },
  START: { from: 'PAID', to: 'PREPARING' },
  READY: { from: 'PREPARING', to: 'READY' },
  HANDOVER: { from: 'READY', to: 'COMPLETED' },
} as const;

class StoreAction {
  @IsUUID('4') requestId: string;
  @IsIn([...Object.keys(steps),'INCIDENT']) action: keyof typeof steps | 'INCIDENT';
  @IsOptional() @IsString() @MaxLength(10) pickupCode?: string;
  @IsOptional() @IsString() @MaxLength(300) note?: string;
}

class SetRole {
  @IsEmail() @MaxLength(254) email: string;
  @IsOptional() @IsIn(['CUSTOMER','STAFF','ADMIN']) expectedRole?: AuthenticatedUser['role'];
  @IsIn(['CUSTOMER','STAFF','ADMIN']) role: AuthenticatedUser['role'];
}

@Controller('store')
@UseGuards(JwtAuthGuard, StoreStaffGuard)
export class StoreOperationsController {
  constructor(private readonly db: DataSource) {}

  @Get('queue')
  @Header('Cache-Control','private, no-store')
  async queue(@Query('after', new DefaultValuePipe(0), ParseIntPipe) after: number) {
    if (after < 0 || after > 2147483647) throw new BadRequestException('Mốc trang không hợp lệ.');
    const rows = await this.db.query(`SELECT o.id,o.status,o."createdAt" AT TIME ZONE 'UTC' AS "createdAt",o."pickupMethod",o."tableNumber",
      EXISTS (SELECT FROM store_order_actions a WHERE a.order_id=o.id AND a.action='ACCEPT') AS accepted,
      (SELECT count(*)::int FROM store_order_actions a WHERE a.order_id=o.id AND a.action='INCIDENT') AS incidents,
      (SELECT a.note FROM store_order_actions a WHERE a.order_id=o.id AND a.action='INCIDENT' ORDER BY a.id DESC LIMIT 1) AS "latestIncident",
      (SELECT jsonb_agg(jsonb_build_object('name',i."productName",'size',i.size,'quantity',i.quantity,
        'toppings',i.toppings,'note',i.note) ORDER BY i.id) FROM order_items i WHERE i."orderId"=o.id) AS items
      FROM orders o WHERE o.id>$1 AND o.status IN ('PAID','PREPARING','READY')
        AND EXISTS (SELECT FROM payments p WHERE p."orderId"=o.id AND p.status='SUCCESS')
      AND NOT EXISTS (SELECT FROM store_refunds r JOIN payments p ON p.id=r.payment_id WHERE p."orderId"=o.id AND r.status='QUEUED')
      ORDER BY o.id LIMIT 51`,[after]);
    return { orders:rows.slice(0,50), next:rows.length>50 ? rows[49].id : null };
  }

  @Get('stock-alerts')
  @Header('Cache-Control','private, no-store')
  alerts() {
    return this.db.query(`SELECT id,name,unit,saleable_ingredient(ingredients) AS available,low_stock AS threshold
      FROM ingredients WHERE active AND saleable_ingredient(ingredients)<=low_stock ORDER BY name,id`);
  }

  @Post('orders/:id/actions')
  @HttpCode(200)
  async action(@Param('id', ParseIntPipe) id: number, @Body() dto: StoreAction, @CurrentUser() actor: AuthenticatedUser) {
    if (id < 1 || id > 2147483647) throw new NotFoundException();
    const note = dto.note?.trim() || null;
    if (dto.action === 'INCIDENT' ? !note : note !== null) throw new BadRequestException('Nội dung sự cố không hợp lệ.');
    if (dto.action !== 'HANDOVER' && dto.pickupCode !== undefined) throw new BadRequestException('Mã nhận chỉ dùng khi bàn giao.');
    if (dto.action === 'HANDOVER' && !/^[A-F0-9]{10}$/i.test(dto.pickupCode ?? '')) throw new BadRequestException('Mã nhận gồm 10 ký tự.');
    const accepted = await this.db.transaction(async tx => {
      const [staff] = await tx.query('SELECT role FROM users WHERE id=$1 FOR NO KEY UPDATE',[actor.id]);
      if (!staff || !['STAFF','ADMIN'].includes(staff.role)) throw new ForbiddenException();
      const [prior] = await tx.query('SELECT order_id,action,note FROM store_order_actions WHERE actor_id=$1 AND request_key=$2',[actor.id,dto.requestId]);
      if (prior) {
        if (prior.order_id!==id || (prior.action==='PICKUP_REJECTED' ? 'HANDOVER' : prior.action)!==dto.action || prior.note!==note)
          throw new ConflictException('Yêu cầu đã dùng cho thao tác khác.');
        return prior.action!=='PICKUP_REJECTED';
      }
      const [order] = await tx.query(`SELECT status,pickup_code FROM orders o WHERE o.id=$1 AND EXISTS
        (SELECT FROM payments p WHERE p."orderId"=o.id AND p.status='SUCCESS') FOR UPDATE OF o`,[id]);
      if (!order) throw new NotFoundException('Không tìm thấy đơn đã thanh toán.');
      const [refund] = await tx.query(`SELECT r.id FROM store_refunds r JOIN payments p ON p.id=r.payment_id
        WHERE p."orderId"=$1 AND r.status IN ('QUEUED','CONFIRMED') LIMIT 1`,[id]);
      if (refund) throw new ConflictException('Đơn đang hoàn tiền hoặc đã hoàn tiền.');
      if (!['PAID','PREPARING','READY'].includes(order.status)) throw new ConflictException('Đơn đã kết thúc.');
      let action: string = dto.action;
      if (dto.action !== 'INCIDENT') {
        const step=steps[dto.action];
        if (order.status!==step.from) throw new ConflictException('Trạng thái đơn đã thay đổi. Hãy tải lại hàng đợi.');
        if (dto.action==='ACCEPT' || dto.action==='START') {
          const [confirmation]=await tx.query("SELECT id FROM store_order_actions WHERE order_id=$1 AND action='ACCEPT'",[id]);
          if (dto.action==='ACCEPT' ? !!confirmation : !confirmation) throw new ConflictException('Vui lòng kiểm tra bước nhận đơn.');
        }
        if (dto.action==='HANDOVER') {
          const [recent]=await tx.query(`SELECT count(*)::int AS attempts FROM store_order_actions WHERE order_id=$1
            AND action='PICKUP_REJECTED' AND occurred_at>statement_timestamp()-interval '1 minute'`,[id]);
          if (recent.attempts>=5) throw new ConflictException('Quá số lần kiểm tra mã. Vui lòng thử lại sau một phút.');
          if (order.pickup_code!==dto.pickupCode?.toUpperCase()) action='PICKUP_REJECTED';
        }
        if (action!=='PICKUP_REJECTED' && step.to!==step.from) await tx.query('UPDATE orders SET status=$1 WHERE id=$2',[step.to,id]);
      }
      await tx.query('INSERT INTO store_order_actions(order_id,actor_id,action,request_key,note) VALUES($1,$2,$3,$4,$5)',
        [id,actor.id,action,dto.requestId,note]);
      return action!=='PICKUP_REJECTED';
    });
    if (!accepted) throw new BadRequestException('Mã nhận đồ uống không khớp.');
    return { recorded:true };
  }

  @Post('accounts/role')
  @UseGuards(AdminGuard)
  @HttpCode(200)
  async role(@Body() dto: SetRole, @CurrentUser() admin: AuthenticatedUser) {
    return this.db.transaction(async tx => {
      // Serialize administrative role changes, including reciprocal demotions.
      await tx.query('SELECT pg_advisory_xact_lock(17965159,1)');
      const [actor]=await tx.query('SELECT role FROM users WHERE id=$1 FOR SHARE',[admin.id]);
      if (actor?.role!=='ADMIN') throw new ForbiddenException();
      const [user]=await tx.query('SELECT id,role FROM users WHERE email=$1 FOR UPDATE',[dto.email.trim().toLowerCase()]);
      if (!user) throw new NotFoundException('Không tìm thấy tài khoản.');
      if (dto.expectedRole && user.role!==dto.expectedRole) throw new ConflictException('Vai trò đã thay đổi. Vui lòng tải lại tài khoản.');
      if (user.id===admin.id && dto.role!=='ADMIN') throw new ConflictException('Hãy dùng tài khoản quản trị khác để đổi vai trò của bạn.');
      if (user.role!==dto.role) {
        await tx.query('UPDATE users SET role=$1 WHERE id=$2',[dto.role,user.id]);
        await tx.query('INSERT INTO account_role_history(actor_id,subject_id,previous_role,role) VALUES($1,$2,$3,$4)',[admin.id,user.id,user.role,dto.role]);
      }
      return { id:user.id, role:dto.role };
    });
  }
}
