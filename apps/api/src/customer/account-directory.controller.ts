import { BadRequestException, Body, ConflictException, Controller, DefaultValuePipe, ForbiddenException, Get, Header, NotFoundException, Param, ParseIntPipe, Put, Query, UseGuards } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AdminGuard } from '../auth/admin.guard';
import type { AuthenticatedUser } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Profile } from './profile.dto';

@Controller('store/accounts')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AccountDirectoryController {
  constructor(private readonly db: DataSource) {}

  @Get()
  @Header('Cache-Control','private, no-store')
  async list(@Query('q', new DefaultValuePipe('')) q: string, @Query('role', new DefaultValuePipe('')) role: string,
    @Query('after', new DefaultValuePipe(0),ParseIntPipe) after: number) {
    if (typeof q!=='string' || q.length>254 || !['','ADMIN','STAFF','CUSTOMER'].includes(role) || after<0 || after>2147483647) {
      throw new BadRequestException('Bộ lọc tài khoản không hợp lệ.');
    }
    const rows = await this.db.query(`SELECT id,email,profile_name AS name,role FROM users
      WHERE id>$1 AND ($2='' OR role=$2) AND ($3='' OR strpos(lower(email),lower($3))>0
        OR strpos(lower(profile_name COLLATE "vi-x-icu"),lower($3 COLLATE "vi-x-icu"))>0)
      ORDER BY id LIMIT 26`,[after,role,q.trim()]);
    const accounts = rows.slice(0,25);
    return {accounts,next: rows.length>25 ? accounts[24].id : null};
  }

  @Get(':id')
  @Header('Cache-Control','private, no-store')
  async detail(@Param('id',ParseIntPipe) id: number) {
    return this.db.transaction('REPEATABLE READ', async tx => {
      const [account] = await tx.query(`SELECT id,email,role,"createdAt",profile_name AS name,profile_phone AS phone,
        profile_revision AS revision FROM users WHERE id=$1`,[id]);
      if (!account) throw new NotFoundException('Không tìm thấy tài khoản.');
      const history = await tx.query(`SELECT * FROM (
        SELECT 'ROLE' AS kind,id,actor_id,occurred_at,previous_role,role,false AS name_changed,false AS phone_changed
          FROM account_role_history WHERE subject_id=$1
        UNION ALL SELECT 'PROFILE',id,actor_id,occurred_at,NULL,NULL,name_changed,phone_changed
          FROM admin_profile_changes WHERE subject_id=$1
        ) events ORDER BY occurred_at DESC,kind,id DESC LIMIT 50`,[id]);
      return {account,history};
    });
  }

  @Put(':id/profile')
  async update(@Param('id',ParseIntPipe) id: number, @Body() dto: Profile, @CurrentUser() admin: AuthenticatedUser) {
    return this.db.transaction(async tx => {
      await tx.query('SELECT pg_advisory_xact_lock(17965159,1)');
      const [actor] = await tx.query('SELECT role FROM users WHERE id=$1 FOR SHARE',[admin.id]);
      if (actor?.role!=='ADMIN') throw new ForbiddenException();
      const [current] = await tx.query('SELECT profile_name,profile_phone,profile_revision FROM users WHERE id=$1 FOR UPDATE',[id]);
      if (!current) throw new NotFoundException('Không tìm thấy tài khoản.');
      if (dto.revision!==current.profile_revision) throw new ConflictException('Hồ sơ đã thay đổi. Vui lòng tải lại tài khoản.');
      const name = dto.name.trim(), phone = dto.phone.trim();
      const nameChanged = name!==current.profile_name, phoneChanged = phone!==current.profile_phone;
      if (!nameChanged && !phoneChanged) return {revision:dto.revision};
      const revision = dto.revision+1;
      await tx.query('UPDATE users SET profile_name=$1,profile_phone=$2,profile_revision=$3 WHERE id=$4',[name,phone,revision,id]);
      await tx.query(`INSERT INTO admin_profile_changes(subject_id,actor_id,revision,name_changed,phone_changed)
        VALUES($1,$2,$3,$4,$5)`,[id,admin.id,revision,nameChanged,phoneChanged]);
      return {revision};
    });
  }
}
