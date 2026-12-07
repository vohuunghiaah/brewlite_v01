import { Body, ConflictException, Controller, ForbiddenException, Get, Header, NotFoundException, Param, ParseIntPipe, Post, Put, UseGuards } from '@nestjs/common';
import { IsBoolean, IsInt, IsOptional, IsString, IsUrl, Matches, Max, MaxLength, Min } from 'class-validator';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import { AdminGuard } from '../auth/admin.guard';
import type { AuthenticatedUser } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

class OptionInput {
  @IsString() @Matches(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ()-]*$/u) @MaxLength(80) label: string;
  @IsInt() @Min(0) @Max(999999) price: number;
  @IsBoolean() active: boolean;
}
class OptionEdit extends OptionInput {
  @IsInt() @Min(1) expectedVersion: number;
}
@Controller('menu-options')
export class MenuOptionsController {
  constructor(private readonly db: DataSource) {}
  @Get() @Header('Cache-Control','no-store')
  list() { return this.db.query('SELECT kind,code,label,price FROM menu_options WHERE active ORDER BY id'); }
}

class CategoryInput {
  @IsString() @Matches(/\S/) @MaxLength(100) name: string;
}
class CategoryEdit extends CategoryInput {
  @IsBoolean() active: boolean;
  @IsInt() @Min(1) expectedVersion: number;
}
class ProductInput {
  @IsString() @Matches(/\S/) @MaxLength(150) name: string;
  @IsString() @MaxLength(4000) description: string;
  @IsInt() @Min(1) @Max(99999999) price: number;
  @IsBoolean() isAvailable: boolean;
  @IsInt() @Min(1) categoryId: number;
  @IsOptional() @IsUrl({protocols:['https','http'],require_protocol:true}) @MaxLength(500) imageUrl?: string;
}
class ProductEdit extends ProductInput {
  @IsInt() @Min(1) expectedVersion: number;
}

@Controller('catalog')
@UseGuards(JwtAuthGuard, AdminGuard)
export class CatalogController {
  constructor(private readonly db: DataSource) {}

  @Get('categories')
  @Header('Cache-Control', 'private, no-store')
  categories() { return this.db.query('SELECT id,name,active,revision FROM product_categories ORDER BY id'); }

  @Get('changes')
  @Header('Cache-Control', 'private, no-store')
  changes() {
    return this.db.query(`SELECT id,entity,record_id,actor_id,before_value,after_value,created_at FROM catalog_changes ORDER BY id DESC LIMIT 100`);
  }

  private async write<T>(actor: AuthenticatedUser, work: (tx: EntityManager) => Promise<T>) {
    try {
      return await this.db.transaction(async tx => {
        const [user] = await tx.query('SELECT role FROM users WHERE id=$1 FOR SHARE',[actor.id]);
        if (user?.role !== 'ADMIN') throw new ForbiddenException();
        await tx.query("SELECT set_config('brewlite.catalog_actor',$1,true)", [String(actor.id)]);
        return work(tx);
      });
    } catch (error) {
      if (error instanceof QueryFailedError && error.driverError.code === '23505') {
        throw new ConflictException('Tên đã được sử dụng.');
      }
      throw error;
    }
  }

  private checkCategoryName(input: CategoryInput) {
    const name = input.name.trim().normalize('NFC');
    if (name.toLocaleLowerCase('vi') === 'tất cả') throw new ConflictException('Tên này dùng cho bộ lọc toàn thực đơn.');
    return name;
  }

  @Get('options')
  @Header('Cache-Control','private, no-store')
  options() { return this.db.query('SELECT * FROM menu_options ORDER BY id'); }

  @Post('toppings')
  createTopping(@CurrentUser() actor: AuthenticatedUser, @Body() dto: OptionInput) {
    return this.write(actor, async tx => {
      const label = dto.label.trim().normalize('NFC');
      const [option] = await tx.query("INSERT INTO menu_options(kind,code,label,price,active) VALUES('TOPPING',$1,$1,$2,$3) RETURNING *",
        [label,dto.price,dto.active]);
      return option;
    });
  }

  @Put('options/:id')
  editOption(@CurrentUser() actor: AuthenticatedUser, @Param('id',ParseIntPipe) id:number, @Body() dto: OptionEdit) {
    return this.write(actor, async tx => {
      await tx.query('SELECT pg_advisory_xact_lock(17965169,1)');
      const [current] = await tx.query('SELECT * FROM menu_options WHERE id=$1 FOR UPDATE',[id]);
      if (!current) throw new NotFoundException();
      if (current.revision!==dto.expectedVersion) throw new ConflictException('Tùy chọn đã thay đổi. Hãy tải lại.');
      const label = dto.label.trim().normalize('NFC');
      if (current.kind==='TOPPING' && label!==current.code) throw new ConflictException('Tên topping gắn với công thức. Hãy tạo topping mới khi cần đổi tên.');
      const [edited] = await tx.query(`WITH edited AS (UPDATE menu_options SET label=$2,price=$3,active=$4,revision=revision+1 WHERE id=$1 RETURNING *) SELECT * FROM edited`,
        [id,label,dto.price,dto.active]);
      return edited;
    });
  }

  @Post('categories')
  addCategory(@CurrentUser() actor: AuthenticatedUser, @Body() dto: CategoryInput) {
    return this.write(actor, async tx => {
      const [category] = await tx.query('INSERT INTO product_categories(name) VALUES($1) RETURNING *',[this.checkCategoryName(dto)]);
      return category;
    });
  }

  @Put('categories/:id')
  editCategory(@CurrentUser() actor: AuthenticatedUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CategoryEdit) {
    return this.write(actor, async tx => {
      const [category] = await tx.query('SELECT revision FROM product_categories WHERE id=$1 FOR UPDATE',[id]);
      if (!category) throw new NotFoundException();
      if (category.revision !== dto.expectedVersion) throw new ConflictException('Nhóm món đã thay đổi. Vui lòng tải lại.');
      if (!dto.active) {
        const [reference] = await tx.query(`SELECT 1 FROM products WHERE category_id=$1
          UNION ALL SELECT 1 FROM catalog_seed_map WHERE category_id=$1 AND NOT initialized LIMIT 1`,[id]);
        if (reference) throw new ConflictException('Hãy chuyển các món sang nhóm khác trước khi ẩn nhóm.');
      }
      const [edited] = await tx.query(`WITH edited AS (UPDATE product_categories SET name=$2,active=$3,revision=revision+1 WHERE id=$1 RETURNING *) SELECT * FROM edited`,
        [id,this.checkCategoryName(dto),dto.active]);
      return edited;
    });
  }

  private async productValues(tx: EntityManager, dto: ProductInput) {
    const [category] = await tx.query('SELECT active FROM product_categories WHERE id=$1 FOR SHARE',[dto.categoryId]);
    if (!category?.active) throw new ConflictException('Hãy chọn nhóm món đang sử dụng.');
    return [dto.name.trim(),dto.description.trim(),dto.price,dto.categoryId,dto.isAvailable,dto.imageUrl ?? null];
  }

  @Post('products')
  addProduct(@CurrentUser() actor: AuthenticatedUser, @Body() dto: ProductInput) {
    return this.write(actor, async tx => {
      const values = await this.productValues(tx,dto);
      const [product] = await tx.query(`INSERT INTO products(name,description,price,category_id,"isAvailable","imageUrl",stock)
        VALUES($1,$2,$3,$4,$5,$6,0) RETURNING id,version`,values);
      return product;
    });
  }

  @Put('products/:id')
  editProduct(@CurrentUser() actor: AuthenticatedUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ProductEdit) {
    return this.write(actor, async tx => {
      const values = await this.productValues(tx,dto);
      const [product] = await tx.query('SELECT version FROM products WHERE id=$1 FOR UPDATE',[id]);
      if (!product) throw new NotFoundException();
      if (product.version !== dto.expectedVersion) throw new ConflictException('Món đã thay đổi. Vui lòng tải lại.');
      const [edited] = await tx.query(`WITH edited AS (UPDATE products SET name=$1,description=$2,price=$3,category_id=$4,
        "isAvailable"=$5,"imageUrl"=$6,"updatedAt"=now(),version=version+1 WHERE id=$7 RETURNING id,version) SELECT * FROM edited`,[...values,id]);
      return edited;
    });
  }
}
