import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { MAX_MONEY_AMOUNT } from '../../products/product-money.js';

export class CalculatePriceDto {
  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'El costo debe ser un número con hasta 2 decimales' },
  )
  @Min(0.01, { message: 'El costo debe ser mayor a cero' })
  @Max(MAX_MONEY_AMOUNT, {
    message: 'El costo supera el máximo permitido',
  })
  costPrice: number;

  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'El margen deseado debe ser un número con hasta 2 decimales' },
  )
  @Min(0, { message: 'El margen deseado debe ser mayor o igual a cero' })
  @Max(99.99, { message: 'El margen deseado debe ser menor a 100%' })
  desiredMargin: number;

  @IsOptional()
  @IsUUID('4', { message: 'El producto debe ser un UUID válido' })
  productId?: string;
}
