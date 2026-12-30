import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { dashboardKeys } from '../dashboard/dashboard-keys.ts';
import { priceHistoryKeys } from '../history/history-keys.ts';
import { productKeys } from '../products/product-keys.ts';
import {
  invalidateCommercialQueries,
  invalidateDashboardAndHistoryQueries,
  invalidateDashboardQueries,
} from './invalidate-commercial.ts';

describe('invalidate commercial queries', () => {
  it('invalidates products, dashboard and history after catalog changes', async () => {
    const queryClient = new QueryClient();
    const spy = vi.spyOn(queryClient, 'invalidateQueries');

    await invalidateCommercialQueries(queryClient);

    expect(spy).toHaveBeenCalledWith({ queryKey: productKeys.all });
    expect(spy).toHaveBeenCalledWith({ queryKey: dashboardKeys.all });
    expect(spy).toHaveBeenCalledWith({ queryKey: priceHistoryKeys.all });
  });

  it('invalidates dashboard queries after category changes', async () => {
    const queryClient = new QueryClient();
    const spy = vi.spyOn(queryClient, 'invalidateQueries');

    await invalidateDashboardQueries(queryClient);

    expect(spy).toHaveBeenCalledWith({ queryKey: dashboardKeys.all });
  });

  it('invalidates dashboard and history after category changes', async () => {
    const queryClient = new QueryClient();
    const spy = vi.spyOn(queryClient, 'invalidateQueries');

    await invalidateDashboardAndHistoryQueries(queryClient);

    expect(spy).toHaveBeenCalledWith({ queryKey: dashboardKeys.all });
    expect(spy).toHaveBeenCalledWith({ queryKey: priceHistoryKeys.all });
  });
});
