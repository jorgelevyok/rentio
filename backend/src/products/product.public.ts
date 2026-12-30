import type { Product } from './product.entity.js';
import { parseStoredMoney } from './product-money.js';
import { calculateProfitability } from './product-profitability.js';

export interface PublicProductCategory {
  publicId: string;
  name: string;
}

export interface PublicProduct {
  publicId: string;
  name: string;
  description: string | null;
  sku: string | null;
  category: PublicProductCategory;
  costPrice: number;
  salePrice: number;
  unitProfit: number;
  profitMargin: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedProducts {
  data: PublicProduct[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export function toPublicProduct(product: Product): PublicProduct {
  const costPrice = parseStoredMoney(product.costPrice);
  const salePrice = parseStoredMoney(product.salePrice);
  const profitability = calculateProfitability(costPrice, salePrice);

  return {
    publicId: product.publicId,
    name: product.name,
    description: product.description,
    sku: product.sku,
    category: {
      publicId: product.category.publicId,
      name: product.category.name,
    },
    costPrice,
    salePrice,
    unitProfit: profitability.unitProfit,
    profitMargin: profitability.profitMargin,
    isActive: product.isActive,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

export function normalizeProductName(name: string): string {
  return name.trim();
}

export function normalizeProductDescription(
  description: string | null | undefined,
): string | null {
  if (description === undefined || description === null) {
    return null;
  }

  const trimmed = description.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeProductSku(
  sku: string | null | undefined,
): string | null {
  if (sku === undefined || sku === null) {
    return null;
  }

  const trimmed = sku.trim();
  return trimmed.length > 0 ? trimmed : null;
}
