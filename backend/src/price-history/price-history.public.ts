import type { PriceChangeType } from './price-change-type.js';

export interface PriceHistoryProduct {
  publicId: string;
  name: string;
  sku: string | null;
  deleted: boolean;
}

export interface PublicPriceHistoryListItem {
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

export interface PublicPriceHistoryDetail {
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

export interface PaginatedPriceHistory {
  data: PublicPriceHistoryListItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
