import {
  IsArray, Max, MaxLength, ArrayMaxSize,
  IsEnum,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';
import { ProductSize } from '../entities/order-item.entity';

export { ProductSize };

export class CreateOrderItemDto {
  @IsInt()
  @IsPositive()
  productId: number;

  @IsOptional()
  @IsEnum(ProductSize, { message: 'Kích cỡ phải là SMALL, MEDIUM hoặc LARGE' })
  size?: ProductSize;

  @IsOptional()
  @IsArray() @ArrayMaxSize(5)
  @IsString({ each: true, message: 'Tên topping phải là chuỗi' })
  toppings?: string[];

  @IsOptional()
  @IsString({ message: 'Ghi chú món phải là chuỗi' }) @MaxLength(255)
  note?: string;

  @IsInt()
  @IsPositive() @Max(999)
  quantity: number;
}
