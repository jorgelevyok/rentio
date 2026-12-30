import { Transform, Type } from 'class-transformer';
import {
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MAX_MONEY_AMOUNT } from '../../products/product-money.js';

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

export class ApplyPriceDto {
  @IsUUID('4', { message: 'El producto debe ser un UUID válido' })
  productId: string;

  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'El margen deseado debe ser un número con hasta 2 decimales' },
  )
  @Min(0, { message: 'El margen deseado debe ser mayor o igual a cero' })
  @Max(99.99, { message: 'El margen deseado debe ser menor a 100%' })
  desiredMargin: number;

  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'El costo esperado debe ser un número con hasta 2 decimales' },
  )
  @Min(0.01, { message: 'El costo esperado debe ser mayor a cero' })
  @Max(MAX_MONEY_AMOUNT, {
    message: 'El costo esperado supera el máximo permitido',
  })
  expectedCostPrice: number;

  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    {
      message:
        'El precio de venta esperado debe ser un número con hasta 2 decimales',
    },
  )
  @Min(0.01, { message: 'El precio de venta esperado debe ser mayor a cero' })
  @Max(MAX_MONEY_AMOUNT, {
    message: 'El precio de venta esperado supera el máximo permitido',
  })
  expectedSalePrice: number;

  @IsISO8601(
    { strict: true },
    { message: 'La versión esperada del producto es inválida' },
  )
  expectedUpdatedAt: string;

  @Transform(({ value }: { value: unknown }) => emptyToNull(value))
  @IsOptional()
  @IsString({ message: 'El motivo debe ser un texto' })
  @MaxLength(255, { message: 'El motivo no puede superar los 255 caracteres' })
  reason?: string | null;
}
