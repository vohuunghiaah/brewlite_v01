import {BadRequestException,Body,Controller,Get,Header,HttpCode,NotFoundException,Param,ParseIntPipe,Post,Query,UseGuards} from '@nestjs/common';
import {Type} from 'class-transformer';
import {IsEnum,IsIn,IsInt,IsOptional,IsString,Matches,Max,MaxLength,Min} from 'class-validator';
import {DataSource} from 'typeorm';
import {AdminGuard} from '../auth/admin.guard';
import type {AuthenticatedUser} from '../auth/auth.service';
import {CurrentUser} from '../auth/current-user.decorator';
import {JwtAuthGuard} from '../auth/jwt-auth.guard';
import {cancelUnpaidOrder} from './cancel-unpaid-order';
import {OrderStatus} from './entities/order.entity';

const sources=['ORDER','SERVICE','CANCEL','ADMIN_CANCEL','PAYMENT','REFUND_REQUEST','REFUND_RESULT','ROLE','PROFILE','CATALOG','INGREDIENT','STOCK','RECIPE','SUPPLIER','PROMOTION','PROMOTION_END','POINTS','POINT_RATE'];
class OrderFilters {
  @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(2147483647) before?:number;
  @IsOptional() @IsEnum(OrderStatus) status?:OrderStatus;
  @IsOptional() @IsString() @MaxLength(100) q?:string;
}
class AuditFilters {
  @IsOptional() @IsIn(sources) source?:string;
  @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(2147483647) actorId?:number;
  @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(2147483647) orderId?:number;
  @IsOptional() @Matches(/^[A-Za-z0-9_-]{1,256}$/) cursor?:string;
}
class CancelRequest { @IsString() @Matches(/\S/) @MaxLength(250) reason:string; }

function readCursor(token?:string): [string|null,string|null,string|null] {
  if (!token) return [null,null,null];
  try {
    const parts:unknown=JSON.parse(Buffer.from(token,'base64url').toString('utf8'));
    if (Array.isArray(parts) && parts.length===3 && parts.every(v=>typeof v==='string')
        && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/.test(parts[0]) && Number.isFinite(Date.parse(parts[0]))
        && new Date(parts[0]).toISOString().slice(0,19)===parts[0].slice(0,19)
        && sources.includes(parts[1]) && /^[A-Za-z0-9_-]{1,32}$/.test(parts[2])) return [parts[0],parts[1],parts[2]];
  } catch { /* malformed cursor */ }
  throw new BadRequestException('Mốc nhật ký không hợp lệ.');
}

@Controller('store')
@UseGuards(JwtAuthGuard,AdminGuard)
export class StoreHistoryController {
  constructor(private readonly db: DataSource) {}

  @Get('orders')
  @Header('Cache-Control','private, no-store')
  async orders(@Query() filters:OrderFilters) {
    const rows=await this.db.query(`SELECT id,"orderCode","customerName",status,"totalAmount","createdAt" AT TIME ZONE 'UTC' AS "createdAt"
      FROM orders WHERE ($1::int IS NULL OR id<$1) AND ($2::text IS NULL OR status=$2)
      AND ($3='' OR id::text=$3 OR lower("orderCode")=lower($3)
        OR strpos(lower("customerName" COLLATE "vi-x-icu"),lower($3 COLLATE "vi-x-icu"))>0)
      ORDER BY id DESC LIMIT 26`,[filters.before ?? null,filters.status ?? null,filters.q?.trim() ?? '']);
    return {items:rows.slice(0,25),next:rows.length>25 ? rows[24].id : null};
  }

  @Get('orders/:id')
  @Header('Cache-Control','private, no-store')
  async order(@Param('id',ParseIntPipe) id:number) {
    if (id<1 || id>2147483647) throw new NotFoundException();
    return this.db.transaction('REPEATABLE READ',async tx=>{
      const [order]=await tx.query(`SELECT o.id,o."orderCode",o."customerName",o.status,o."createdAt" AT TIME ZONE 'UTC' AS "createdAt",o."pickupMethod",o."tableNumber",
        o."totalAmount",o.discount_amount AS discount,o.refunded_amount AS refunded,c.reason AS "cancelReason",
        (o.ingredient_checkout AND o.status IN ('PENDING','PAYMENT_FAILED') AND o.expires_at>clock_timestamp() AND NOT EXISTS
          (SELECT FROM payments p WHERE p."orderId"=o.id AND p.status IN ('PENDING','SUCCESS','REFUND_PENDING'))) AS "canCancel"
        FROM orders o LEFT JOIN admin_order_cancellations c ON c.order_id=o.id WHERE o.id=$1`,[id]);
      if (!order) throw new NotFoundException('Không tìm thấy đơn.');
      const items=await tx.query(`SELECT id,"productName",size,toppings,quantity,"unitPrice",subtotal FROM order_items WHERE "orderId"=$1 ORDER BY id`,[id]);
      return {order,items};
    });
  }

  @Post('orders/:id/cancel') @HttpCode(200)
  cancel(@Param('id',ParseIntPipe) id:number,@Body() dto:CancelRequest,@CurrentUser() admin:AuthenticatedUser) {
    return cancelUnpaidOrder(this.db,id,{kind:'admin',id:admin.id,reason:dto.reason.trim()});
  }

  @Get('audit')
  @Header('Cache-Control','private, no-store')
  async audit(@Query() filters:AuditFilters) {
    const boundary=readCursor(filters.cursor);
    const rows=await this.db.query(`SELECT source,event_key,action,subject,actor_id,order_id,
        to_char(occurred_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS occurred_at
      FROM store_audit_events e WHERE ($1::text IS NULL OR source=$1) AND ($2::int IS NULL OR actor_id=$2)
        AND ($3::int IS NULL OR order_id=$3)
        AND ($4::timestamptz IS NULL OR (e.occurred_at,source,event_key)<($4::timestamptz,$5::text,$6::text))
      ORDER BY e.occurred_at DESC,source DESC,event_key DESC LIMIT 31`,[filters.source ?? null,filters.actorId ?? null,filters.orderId ?? null,...boundary]);
    const items=rows.slice(0,30);
    const last=items[29];
    return {items,next:rows.length>30 ? Buffer.from(JSON.stringify([last.occurred_at,last.source,last.event_key])).toString('base64url') : null};
  }
}
