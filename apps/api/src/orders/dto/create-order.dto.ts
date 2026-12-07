import {
  IsObject, Matches, IsInt, Min, Max, IsUUID, ArrayMaxSize,
  IsString,
  IsNotEmpty,
  IsOptional,
  MaxLength,
  IsArray,
  ValidateNested,
  ArrayMinSize,
} from 'class-validator';

import { Type } from 'class-transformer';
import { CreateOrderItemDto } from './create-order-item.dto';

class OrderPromotion {
  @Matches(/^[A-Z0-9][A-Z0-9_-]{1,31}$/) code: string;
  @IsInt() @Min(1) @Max(999999999999) netCents: number;
}

class OrderReward {
  @IsInt() @Min(1) @Max(1000000) points: number;
  @IsInt() @Min(1) @Max(999999999999) netCents: number;
}

export class CreateOrderDto {
  @IsOptional() @IsObject() @ValidateNested() @Type(() => OrderReward)
  reward?: OrderReward;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => OrderPromotion)
  promotion?: OrderPromotion;

  @IsOptional() @IsUUID('4')
  checkoutSessionId?: string;

  @IsOptional() @IsInt() @Min(0) @Max(2147483647)
  cartRevision?: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  customerName: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  customerPhone: string;

  @IsOptional()
  @IsString()
  note?: string;

  @IsArray()
  @ArrayMinSize(1) @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}