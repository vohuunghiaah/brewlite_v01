import { Body, ConflictException, Controller, ForbiddenException, Get, Header, NotFoundException, Param, ParseIntPipe, Post, Put, UseGuards } from '@nestjs/common';
import { IsBoolean,IsInt,IsString,Matches,Max,MaxLength,Min } from 'class-validator';
import { DataSource,EntityManager } from 'typeorm';
import { AdminGuard } from '../auth/admin.guard';
import type { AuthenticatedUser } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

class SupplierDetails {
  @IsString() @Matches(/\S/) @MaxLength(150) name:string;
  @IsString() @MaxLength(180) contact:string;
}
class NewSupplier extends SupplierDetails {
  @Matches(/^[A-Za-z0-9][A-Za-z0-9_-]{0,35}$/) code:string;
}
class EditSupplier extends SupplierDetails {
  @IsBoolean() active:boolean;
  @IsInt() @Min(0) @Max(2147483646) revision:number;
}

@Controller('inventory/suppliers')
@UseGuards(JwtAuthGuard,AdminGuard)
export class SuppliersController {
  constructor(private readonly db:DataSource) {}
  @Get() @Header('Cache-Control','private, no-store')
  list(){return this.db.query('SELECT * FROM suppliers ORDER BY active DESC,name,id');}

  private async requireAdmin(tx:EntityManager,id:number) {
    const [actor]=await tx.query('SELECT role FROM users WHERE id=$1 FOR SHARE',[id]);
    if(actor?.role!=='ADMIN') throw new ForbiddenException();
  }

  @Post()
  create(@CurrentUser() actor:AuthenticatedUser,@Body() dto:NewSupplier) {
    return this.db.transaction(async tx=>{
      await this.requireAdmin(tx,actor.id);
      const [supplier]=await tx.query('INSERT INTO suppliers(code,name,contact) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING *',
        [dto.code.toUpperCase(),dto.name.trim(),dto.contact.trim()]);
      if(!supplier) throw new ConflictException('Mã nhà cung cấp đã tồn tại.');
      await tx.query('INSERT INTO supplier_changes(supplier_id,actor_id,new_value) VALUES($1,$2,$3)',[supplier.id,actor.id,supplier]);
      return supplier;
    });
  }

  @Put(':id')
  update(@CurrentUser() actor:AuthenticatedUser,@Param('id',ParseIntPipe) id:number,@Body() dto:EditSupplier) {
    return this.db.transaction(async tx=>{
      await this.requireAdmin(tx,actor.id);
      const [before]=await tx.query('SELECT * FROM suppliers WHERE id=$1 FOR UPDATE',[id]);
      if(!before) throw new NotFoundException();
      if(before.revision!==dto.revision) throw new ConflictException('Nhà cung cấp đã thay đổi. Vui lòng tải lại.');
      const [after]=await tx.query(`WITH edited AS (UPDATE suppliers SET name=$2,contact=$3,active=$4,revision=revision+1 WHERE id=$1 RETURNING *)
        SELECT * FROM edited`,[id,dto.name.trim(),dto.contact.trim(),dto.active]);
      await tx.query('INSERT INTO supplier_changes(supplier_id,actor_id,previous_value,new_value) VALUES($1,$2,$3,$4)',[id,actor.id,before,after]);
      return after;
    });
  }
}
