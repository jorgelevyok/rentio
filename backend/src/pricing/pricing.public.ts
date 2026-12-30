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
