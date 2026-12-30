import type { QueryClient } from '@tanstack/react-query';
import { dashboardKeys } from '../dashboard/dashboard-keys.ts';
import { priceHistoryKeys } from '../history/history-keys.ts';
import { productKeys } from '../products/product-keys.ts';

export async function invalidateCommercialQueries(
  queryClient: QueryClient,
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: productKeys.all }),
    queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
    queryClient.invalidateQueries({ queryKey: priceHistoryKeys.all }),
  ]);
}

export async function invalidateDashboardQueries(
  queryClient: QueryClient,
): Promise<void> {
  await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
}

export async function invalidateDashboardAndHistoryQueries(
  queryClient: QueryClient,
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
    queryClient.invalidateQueries({ queryKey: priceHistoryKeys.all }),
  ]);
}
