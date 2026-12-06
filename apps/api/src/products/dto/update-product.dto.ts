
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsInt,
  Matches,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateProductDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @Matches(/^\d{1,8}(?:\.\d{1,2})?$/, {message:'Giá bán phải từ 0 đến 99.999.999,99 đồng.'})
  price?: string;

  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  stock?: number;
}
