import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const CATEGORY_SORT_FIELDS = ['name', 'createdAt'] as const;
export const CATEGORY_SORT_ORDERS = ['asc', 'desc'] as const;

export type CategorySortField = (typeof CATEGORY_SORT_FIELDS)[number];
export type CategorySortOrder = (typeof CATEGORY_SORT_ORDERS)[number];

export class QueryCategoriesDto {
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') {
      return value;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @IsOptional()
  @IsString({ message: 'La búsqueda debe ser un texto' })
  @MaxLength(100, {
    message: 'La búsqueda no puede superar los 100 caracteres',
  })
  search?: string;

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
  @IsIn(CATEGORY_SORT_FIELDS, {
    message: 'El ordenamiento solo admite name o createdAt',
  })
  sortBy: CategorySortField = 'name';

  @IsOptional()
  @IsIn(CATEGORY_SORT_ORDERS, {
    message: 'El orden solo admite asc o desc',
  })
  sortOrder: CategorySortOrder = 'asc';
}
