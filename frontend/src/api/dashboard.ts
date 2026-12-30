import { apiRequest } from './client.ts';
import { ApiError } from './types.ts';

export const DASHBOARD_PERIODS = [7, 30, 90] as const;
export type DashboardPeriod = (typeof DASHBOARD_PERIODS)[number];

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

export interface DailyPriceUpdate {
  date: string;
  total: number;
  manual: number;
  calculator: number;
  bulkUpdate: number;
}

export interface DashboardAnalytics {
  periodDays: DashboardPeriod;
  startDate: string;
  endDate: string;
  timezone: 'UTC';
  grouping: 'utc-day';
  updatesByDate: DailyPriceUpdate[];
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

export async function getDashboardSummary(
  signal?: AbortSignal,
): Promise<DashboardSummary> {
  const body = await apiRequest<DashboardSummary>('/dashboard/summary', {
    signal,
  });
  return requireBody(body, 'No se pudieron cargar los indicadores');
}

export async function getDashboardAnalytics(
  period: DashboardPeriod,
  signal?: AbortSignal,
): Promise<DashboardAnalytics> {
  const body = await apiRequest<DashboardAnalytics>(
    `/dashboard/analytics?period=${period}`,
    { signal },
  );
  return requireBody(body, 'No se pudieron cargar las estadísticas');
}
