import type { Category } from './category.entity.js';

export interface PublicCategory {
  publicId: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedCategories {
  data: PublicCategory[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export function toPublicCategory(category: Category): PublicCategory {
  return {
    publicId: category.publicId,
    name: category.name,
    description: category.description,
    createdAt: category.createdAt.toISOString(),
    updatedAt: category.updatedAt.toISOString(),
  };
}

export function normalizeCategoryName(name: string): string {
  return name.trim();
}

export function normalizeCategoryDescription(
  description: string | null | undefined,
): string | null {
  if (description === undefined || description === null) {
    return null;
  }

  const trimmed = description.trim();
  return trimmed.length > 0 ? trimmed : null;
}
