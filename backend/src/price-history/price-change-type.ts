export const PRICE_CHANGE_TYPES = [
  'MANUAL',
  'CALCULATOR',
  'BULK_UPDATE',
] as const;

export type PriceChangeType = (typeof PRICE_CHANGE_TYPES)[number];
