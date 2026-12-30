import type { DashboardPeriod } from '../api/dashboard.ts';

export const dashboardKeys = {
  all: ['dashboard'] as const,
  summary: () => [...dashboardKeys.all, 'summary'] as const,
  analytics: (period: DashboardPeriod) =>
    [...dashboardKeys.all, 'analytics', period] as const,
};
