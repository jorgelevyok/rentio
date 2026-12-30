import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNumber,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { MAX_MONEY_AMOUNT } from '../product-money.js';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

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

export class UpdateProductDto {
  @Transform(({ value }: { value: unknown }) => trimString(value))
  @ValidateIf((_, value) => value !== undefined)
  @IsString({ message: 'El nombre debe ser un texto' })
  @MinLength(1, { message: 'El nombre es obligatorio' })
  @MaxLength(150, { message: 'El nombre no puede superar los 150 caracteres' })
  name?: string;

  @Transform(({ value }: { value: unknown }) => emptyToNull(value))
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString({ message: 'La descripción debe ser un texto' })
  @MaxLength(500, {
    message: 'La descripción no puede superar los 500 caracteres',
  })
  description?: string | null;

  @Transform(({ value }: { value: unknown }) => emptyToNull(value))
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString({ message: 'El SKU debe ser un texto' })
  @MaxLength(50, { message: 'El SKU no puede superar los 50 caracteres' })
  sku?: string | null;

  @ValidateIf((_, value) => value !== undefined)
  @IsUUID('4', { message: 'La categoría debe ser un UUID válido' })
  categoryId?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'El costo debe ser un número con hasta 2 decimales' },
  )
  @Min(0, { message: 'El costo debe ser mayor o igual a cero' })
  @Max(MAX_MONEY_AMOUNT, {
    message: 'El costo supera el máximo permitido',
  })
  costPrice?: number;

  @ValidateIf((_, value) => value !== undefined)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'El precio de venta debe ser un número con hasta 2 decimales' },
  )
  @Min(0.01, { message: 'El precio de venta debe ser mayor a cero' })
  @Max(MAX_MONEY_AMOUNT, {
    message: 'El precio de venta supera el máximo permitido',
  })
  salePrice?: number;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean({ message: 'El estado debe ser activo o inactivo' })
  isActive?: boolean;
}
