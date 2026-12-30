import type { PriceHistoryListParams } from '../api/price-history.ts';

export const priceHistoryKeys = {
  all: ['price-history'] as const,
  lists: () => [...priceHistoryKeys.all, 'list'] as const,
  list: (params: PriceHistoryListParams) =>
    [...priceHistoryKeys.lists(), params] as const,
  details: () => [...priceHistoryKeys.all, 'detail'] as const,
  detail: (publicId: string) =>
    [...priceHistoryKeys.details(), publicId] as const,
};
