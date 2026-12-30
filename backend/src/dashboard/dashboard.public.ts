export interface DashboardSummary {
  totalProducts: number;
  activeProducts: number;
  inactiveProducts: number;
  averageMargin: number | null;
  averageUnitProfit: number | null;
  lowMarginProducts: number;
  negativeMarginProducts: number;
  totalCategories: number;
  lowMarginThreshold: number;
  profitabilityDistribution: {
    healthy: number;
    low: number;
    negative: number;
  };
  categoryMargins: {
    items: CategoryMarginItem[];
    total: number;
    truncated: boolean;
    limit: number;
  };
  lowMarginProductItems: LowMarginProductItem[];
}

export interface CategoryMarginItem {
  publicId: string;
  name: string;
  activeProducts: number;
  averageMargin: number;
}

export interface LowMarginProductItem {
  publicId: string;
  name: string;
  category: {
    publicId: string;
    name: string;
  };
  costPrice: number;
  salePrice: number;
  unitProfit: number;
  profitMargin: number;
}

export interface DashboardAnalytics {
  periodDays: 7 | 30 | 90;
  startDate: string;
  endDate: string;
  timezone: 'UTC';
  grouping: 'utc-day';
  updatesByDate: DailyPriceUpdate[];
}

export interface DailyPriceUpdate {
  date: string;
  total: number;
  manual: number;
  calculator: number;
  bulkUpdate: number;
}
