import { apiRequest } from './client.ts';
import { ApiError } from './types.ts';

export const PRICE_CHANGE_TYPES = [
  'MANUAL',
  'CALCULATOR',
  'BULK_UPDATE',
] as const;
export type PriceChangeType = (typeof PRICE_CHANGE_TYPES)[number];
export type PriceHistorySortOrder = 'asc' | 'desc';

export interface PriceHistoryProduct {
  publicId: string;
  name: string;
  sku: string | null;
  deleted: boolean;
}

export interface PriceHistoryListItem {
  publicId: string;
  product: PriceHistoryProduct;
  previousCostPrice: number;
  newCostPrice: number;
  previousSalePrice: number;
  newSalePrice: number;
  salePriceChangePercent: number | null;
  costChangedOnly: boolean;
  changeType: PriceChangeType;
  batchId: string | null;
  createdAt: string;
}

export interface PriceHistoryDetail {
  publicId: string;
  product: PriceHistoryProduct;
  previousCostPrice: number;
  newCostPrice: number;
  previousSalePrice: number;
  newSalePrice: number;
  previousUnitProfit: number;
  newUnitProfit: number;
  previousProfitMargin: number;
  newProfitMargin: number;
  costPriceChange: number;
  salePriceChange: number;
  costPriceChangePercent: number | null;
  salePriceChangePercent: number | null;
  changeType: PriceChangeType;
  batchId: string | null;
  reason: string | null;
  createdAt: string;
}

export interface PriceHistoryListParams {
  search: string;
  productId: string;
  changeType: PriceChangeType | '';
  dateFrom: string;
  dateTo: string;
  batchId: string;
  page: number;
  limit: number;
  sortOrder: PriceHistorySortOrder;
}

export interface PaginatedPriceHistory {
  data: PriceHistoryListItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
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

export async function listPriceHistory(
  params: PriceHistoryListParams,
  signal?: AbortSignal,
): Promise<PaginatedPriceHistory> {
  const query = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit),
    sortOrder: params.sortOrder,
  });

  if (params.search.length > 0) {
    query.set('search', params.search);
  }

  if (params.productId.length > 0) {
    query.set('productId', params.productId);
  }

  if (params.changeType.length > 0) {
    query.set('changeType', params.changeType);
  }

  if (params.dateFrom.length > 0) {
    query.set('dateFrom', params.dateFrom);
  }

  if (params.dateTo.length > 0) {
    query.set('dateTo', params.dateTo);
  }

  if (params.batchId.length > 0) {
    query.set('batchId', params.batchId);
  }

  const body = await apiRequest<PaginatedPriceHistory>(
    `/price-history?${query.toString()}`,
    { signal },
  );

  return requireBody(body, 'No se pudo cargar el historial');
}

export async function getPriceHistory(
  publicId: string,
  signal?: AbortSignal,
): Promise<PriceHistoryDetail> {
  const body = await apiRequest<PriceHistoryDetail>(
    `/price-history/${publicId}`,
    { signal },
  );
  return requireBody(body, 'No se pudo cargar el detalle histórico');
}
