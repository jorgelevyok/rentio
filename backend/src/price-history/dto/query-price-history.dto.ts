import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PRICE_CHANGE_TYPES } from '../price-change-type.js';
import type { PriceChangeType } from '../price-change-type.js';

export const PRICE_HISTORY_SORT_ORDERS = ['asc', 'desc'] as const;
export type PriceHistorySortOrder = (typeof PRICE_HISTORY_SORT_ORDERS)[number];

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class QueryPriceHistoryDto {
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') {
      return value;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @IsOptional()
  @IsString({ message: 'La búsqueda debe ser un texto' })
  @MaxLength(150, {
    message: 'La búsqueda no puede superar los 150 caracteres',
  })
  search?: string;

  @IsOptional()
  @IsUUID('4', { message: 'El producto debe ser un UUID válido' })
  productId?: string;

  @IsOptional()
  @IsIn(PRICE_CHANGE_TYPES, {
    message: 'El tipo solo admite MANUAL, CALCULATOR o BULK_UPDATE',
  })
  changeType?: PriceChangeType;

  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') {
      return value;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @IsOptional()
  @Matches(DATE_PATTERN, {
    message: 'La fecha desde debe tener el formato AAAA-MM-DD',
  })
  dateFrom?: string;

  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') {
      return value;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @IsOptional()
  @Matches(DATE_PATTERN, {
    message: 'La fecha hasta debe tener el formato AAAA-MM-DD',
  })
  dateTo?: string;

  @IsOptional()
  @IsUUID('4', { message: 'El lote debe ser un UUID válido' })
  batchId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La página debe ser un número entero' })
  @Min(1, { message: 'La página debe ser mayor o igual a 1' })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El límite debe ser un número entero' })
  @Min(1, { message: 'El límite debe ser mayor o igual a 1' })
  @Max(100, { message: 'El límite no puede superar 100' })
  limit: number = 10;

  @IsOptional()
  @IsIn(PRICE_HISTORY_SORT_ORDERS, {
    message: 'El orden solo admite asc o desc',
  })
  sortOrder: PriceHistorySortOrder = 'desc';
}
