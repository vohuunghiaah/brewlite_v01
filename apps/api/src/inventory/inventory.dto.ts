import { IsDateString, IsInt, Min, Max, IsBoolean, IsIn, IsString, IsUUID, Matches, MaxLength, ValidateIf } from 'class-validator';

export const baseUnits = ['g', 'ml', 'piece'] as const;
export type BaseUnit = typeof baseUnits[number];
export const movementKinds = ['RECEIPT', 'ISSUE', 'WASTE', 'COUNT'] as const;
export type MovementKind = typeof movementKinds[number];
const quantityPattern = /^(?:0|[1-9]\d{0,11})(?:\.\d{1,3})?$/;

export class CreateIngredientDto {
  @ValidateIf((_,value)=>value!==undefined) @IsBoolean()
  lotTracked?:boolean;
  @IsString() @Matches(/\S/) @MaxLength(120)
  name!: string;

  @IsIn(baseUnits)
  unit!: BaseUnit;

  @Matches(quantityPattern)
  lowStock!: string;
}

export class UpdateIngredientDto {
  @ValidateIf((_,value)=>value!==undefined) @IsBoolean()
  lotTracked?:boolean;
  @ValidateIf((_, value) => value !== undefined)
  @IsString() @Matches(/\S/) @MaxLength(120)
  name?: string;

  @ValidateIf((_, value) => value !== undefined) @Matches(quantityPattern)
  lowStock?: string;

  @ValidateIf((_, value) => value !== undefined) @IsBoolean()
  active?: boolean;
}

export class RecordMovementDto {
  @ValidateIf((_,value)=>value!==undefined) @IsString() @Matches(/\S/) @MaxLength(80)
  lotCode?:string;
  @ValidateIf((_,value)=>value!==undefined) @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true})
  expiresOn?:string;
  @ValidateIf((_,value)=>value!==undefined) @IsInt() @Min(1) @Max(2147483647)
  supplierId?:number;
  @ValidateIf((_,value)=>value!==undefined) @IsString() @Matches(/\S/) @MaxLength(80)
  invoiceReference?:string;
  @IsUUID('4')
  requestId!: string;

  @IsIn(movementKinds)
  kind!: MovementKind;

  @IsIn(['g', 'kg', 'ml', 'l', 'piece'])
  unit!: BaseUnit | 'kg' | 'l';

  @Matches(quantityPattern)
  quantity!: string;

  @ValidateIf((dto: RecordMovementDto, value) => dto.kind === 'RECEIPT' || value !== undefined)
  @Matches(/^(?:0|[1-9]\d{0,13})(?:\.\d{1,2})?$/)
  receiptCost?: string;

  @IsString() @Matches(/\S/) @MaxLength(250)
  reason!: string;
}
