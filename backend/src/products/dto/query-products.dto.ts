import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const PRODUCT_SORT_FIELDS = [
  'name',
  'costPrice',
  'salePrice',
  'createdAt',
] as const;
export const PRODUCT_SORT_ORDERS = ['asc', 'desc'] as const;

export type ProductSortField = (typeof PRODUCT_SORT_FIELDS)[number];
export type ProductSortOrder = (typeof PRODUCT_SORT_ORDERS)[number];

export class QueryProductsDto {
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
  @IsUUID('4', { message: 'La categoría debe ser un UUID válido' })
  categoryId?: string;

  @Transform(({ value }: { value: unknown }) => {
    if (value === undefined || value === null || value === '') {
      return undefined;
    }

    if (value === true || value === 'true') {
      return true;
    }

    if (value === false || value === 'false') {
      return false;
    }

    return value;
  })
  @IsOptional()
  @IsBoolean({ message: 'El estado solo admite true o false' })
  isActive?: boolean;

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
  @IsIn(PRODUCT_SORT_FIELDS, {
    message:
      'El ordenamiento solo admite name, costPrice, salePrice o createdAt',
  })
  sortBy: ProductSortField = 'name';

  @IsOptional()
  @IsIn(PRODUCT_SORT_ORDERS, {
    message: 'El orden solo admite asc o desc',
  })
  sortOrder: ProductSortOrder = 'asc';
}
