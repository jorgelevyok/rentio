import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export const BULK_SCOPES = ['ALL_ACTIVE', 'CATEGORY', 'PRODUCTS'] as const;
export const BULK_OPERATIONS = ['INCREASE', 'DECREASE'] as const;
export const MAX_BULK_PRODUCTS = 500;
export const MAX_INCREASE_PERCENTAGE = 1000;

export type BulkScope = (typeof BULK_SCOPES)[number];
export type BulkOperation = (typeof BULK_OPERATIONS)[number];

function emptyToNull(value: unknown): unknown {
  if (value === undefined || value === null) {
    return value;
  }

  if (typeof value !== 'string') {
    return value;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export class BulkPreviewDto {
  @IsIn(BULK_SCOPES, {
    message: 'El alcance debe ser ALL_ACTIVE, CATEGORY o PRODUCTS',
  })
  scope: BulkScope;

  @ValidateIf((dto: BulkPreviewDto) => dto.scope === 'CATEGORY')
  @IsUUID('4', { message: 'La categoría debe ser un UUID válido' })
  categoryId?: string;

  @ValidateIf((dto: BulkPreviewDto) => dto.scope === 'PRODUCTS')
  @IsArray({ message: 'Los productos deben enviarse como una lista' })
  @ArrayMinSize(1, { message: 'Seleccioná al menos un producto' })
  @ArrayMaxSize(MAX_BULK_PRODUCTS, {
    message: 'La selección supera el máximo de 500 productos',
  })
  @IsUUID('4', {
    each: true,
    message: 'Cada producto debe ser un UUID válido',
  })
  productIds?: string[];

  @IsIn(BULK_OPERATIONS, {
    message: 'La operación debe ser INCREASE o DECREASE',
  })
  operation: BulkOperation;

  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'El porcentaje debe ser un número con hasta 2 decimales' },
  )
  @Min(0.01, { message: 'El porcentaje debe ser mayor a cero' })
  @Max(MAX_INCREASE_PERCENTAGE, {
    message: 'El porcentaje no puede superar 1000%',
  })
  percentage: number;

  @Transform(({ value }: { value: unknown }) => emptyToNull(value))
  @IsOptional()
  @IsString({ message: 'El motivo debe ser un texto' })
  @MaxLength(255, { message: 'El motivo no puede superar los 255 caracteres' })
  reason?: string | null;
}
