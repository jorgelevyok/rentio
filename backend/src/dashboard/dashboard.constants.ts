export const LOW_MARGIN_THRESHOLD = 15;
export const LOW_MARGIN_PRODUCT_LIMIT = 10;
export const CATEGORY_MARGIN_CHART_LIMIT = 8;
export const DASHBOARD_PERIODS = [7, 30, 90] as const;
export const DEFAULT_DASHBOARD_PERIOD = 30;

export type DashboardPeriod = (typeof DASHBOARD_PERIODS)[number];
