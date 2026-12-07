import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { CartRecipeLineDto } from '../inventory/recipes.dto';

export class CartLineDto extends CartRecipeLineDto {
  @IsInt() @Min(1) @Max(999)
  declare quantity: number;

  @IsString() @MaxLength(255)
  note!: string;
}

export class ReplaceCartDto {
  @IsInt() @Min(0) @Max(2147483647)
  revision!: number;

  @IsOptional() @IsUUID('4')
  guestImportId?: string;

  @IsUUID('4')
  requestId!: string;

  @IsArray() @ArrayMaxSize(100) @ValidateNested({each:true}) @Type(() => CartLineDto)
  items!: CartLineDto[];
}
