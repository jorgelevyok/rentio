import { apiRequest } from './client.ts';
import { ApiError } from './types.ts';

export type BulkScope = 'ALL_ACTIVE' | 'CATEGORY' | 'PRODUCTS';
export type BulkOperation = 'INCREASE' | 'DECREASE';

export interface PriceCalculationResult {
  costPrice: number;
  desiredMargin: number;
  recommendedSalePrice: number;
  unitProfit: number;
  effectiveMargin: number;
  markup: number;
}

export interface ApplyPriceResult {
  product: {
    publicId: string;
    costPrice: number;
    salePrice: number;
    unitProfit: number;
    profitMargin: number;
    updatedAt: string;
  };
  applied: boolean;
}

export interface BulkPreviewItem {
  publicId: string;
  name: string;
  sku: string | null;
  category: {
    publicId: string;
    name: string;
  };
  costPrice: number;
  currentSalePrice: number;
  newSalePrice: number;
  currentMargin: number;
  newMargin: number;
  monetaryChange: number;
  percentageChange: number;
  expectedUpdatedAt: string;
  willChange: boolean;
}

export interface BulkPreviewResult {
  previewToken: string;
  expiresAt: string;
  selectedCount: number;
  changingCount: number;
  negativeMarginCount: number;
  items: BulkPreviewItem[];
}

export interface BulkApplyResult {
  batchId: string;
  updatedCount: number;
  unchangedCount: number;
  updatedAt: string;
}

export interface CalculatePriceInput {
  costPrice: number;
  desiredMargin: number;
  productId?: string;
}

export interface ApplyPriceInput {
  productId: string;
  desiredMargin: number;
  expectedCostPrice: number;
  expectedSalePrice: number;
  expectedUpdatedAt: string;
  reason?: string | null;
}

export interface BulkPreviewInput {
  scope: BulkScope;
  categoryId?: string;
  productIds?: string[];
  operation: BulkOperation;
  percentage: number;
  reason?: string | null;
}

function requireBody<T>(body: T | undefined, message: string): T {
  if (body === undefined) {
    throw new ApiError({
      statusCode: 500,
      message,
      error: 'Internal Server Error',
    });
  }

  return body;
}

export async function calculatePrice(
  input: CalculatePriceInput,
): Promise<PriceCalculationResult> {
  const body = await apiRequest<PriceCalculationResult>('/pricing/calculate', {
    method: 'POST',
    body: JSON.stringify(input),
  });

  return requireBody(body, 'No se pudo calcular el precio');
}

export async function applyCalculatedPrice(
  input: ApplyPriceInput,
): Promise<ApplyPriceResult> {
  const body = await apiRequest<ApplyPriceResult>('/pricing/apply', {
    method: 'POST',
    body: JSON.stringify(input),
  });

  return requireBody(body, 'No se pudo aplicar el precio');
}

export async function previewBulkUpdate(
  input: BulkPreviewInput,
): Promise<BulkPreviewResult> {
  const body = await apiRequest<BulkPreviewResult>('/pricing/bulk/preview', {
    method: 'POST',
    body: JSON.stringify(input),
  });

  return requireBody(body, 'No se pudo generar la vista previa');
}

export async function applyBulkUpdate(
  previewToken: string,
): Promise<BulkApplyResult> {
  const body = await apiRequest<BulkApplyResult>('/pricing/bulk/apply', {
    method: 'POST',
    body: JSON.stringify({ previewToken }),
  });

  return requireBody(body, 'No se pudo aplicar la actualización');
}
