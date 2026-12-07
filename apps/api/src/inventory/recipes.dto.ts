import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsDefined, IsArray, IsEnum, IsIn, IsInt, IsPositive, Matches, Max, Min, ValidateIf, ValidateNested } from 'class-validator';
import { ProductSize } from '../orders/entities/order-item.entity';
import { TOPPING_PRICES } from '../products/customization';

export class RecipeLineDto {
  @IsInt() @IsPositive() @Max(2147483647)
  ingredientId!: number;

  @Matches(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,3})?$/)
  quantity!: string;
}

export class PublishRecipeDto {
  @ValidateIf((_, value) => value !== undefined) @IsInt() @IsPositive()
  productId?: number;

  @ValidateIf((_, value) => value !== undefined) @IsEnum(ProductSize)
  size?: ProductSize;

  @ValidateIf((_, value) => value !== undefined) @IsIn(Object.keys(TOPPING_PRICES))
  topping?: string;

  @IsInt() @Min(0)
  previousVersion!: number;

  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100)
  @ValidateNested({each:true}) @Type(() => RecipeLineDto)
  items!: RecipeLineDto[];
}

export class CartRecipeLineDto {
  @IsInt() @IsPositive() @Max(2147483647)
  productId!: number;

  @IsEnum(ProductSize)
  size!: ProductSize;

  @IsInt() @IsPositive() @Max(2147483647)
  quantity!: number;

  @IsArray() @ArrayUnique() @IsIn(Object.keys(TOPPING_PRICES), {each:true})
  toppings!: string[];
}

export class AvailabilityDto {
  @ValidateNested() @Type(() => CartRecipeLineDto)
  @IsDefined()
  selection!: CartRecipeLineDto;

  @IsArray() @ArrayMaxSize(100)
  @ValidateNested({each:true}) @Type(() => CartRecipeLineDto)
  cart!: CartRecipeLineDto[];
}

export class RecipePreviewDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100)
  @ValidateNested({each:true}) @Type(() => CartRecipeLineDto)
  items!: CartRecipeLineDto[];
}
