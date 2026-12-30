import { centsToMoney, moneyToCents } from '../products/product-money.js';
import { calculateProfitability } from '../products/product-profitability.js';

export interface HistoricalSnapshot {
  costPrice: number;
  salePrice: number;
  unitProfit: number;
  profitMargin: number;
}

export function toHistoricalSnapshot(
  costPrice: string | number,
  salePrice: string | number,
): HistoricalSnapshot {
  const profitability = calculateProfitability(costPrice, salePrice);

  return {
    costPrice: centsToMoney(requireCents(costPrice)),
    salePrice: centsToMoney(requireCents(salePrice)),
    unitProfit: profitability.unitProfit,
    profitMargin: profitability.profitMargin,
  };
}

export function monetaryChange(
  previous: string | number,
  next: string | number,
): number {
  return centsToMoney(requireCents(next) - requireCents(previous));
}

export function percentageChange(
  previous: string | number,
  next: string | number,
): number | null {
  const previousCents = requireCents(previous);
  const nextCents = requireCents(next);

  if (previousCents === 0) {
    return null;
  }

  return roundPercent(((nextCents - previousCents) * 10000) / previousCents);
}

export function roundMetric(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error('Invalid metric value');
  }

  return roundPercent(value * 100);
}

function requireCents(value: string | number): number {
  const cents = moneyToCents(value);

  if (cents === null) {
    throw new Error('Invalid monetary value');
  }

  return cents;
}

function roundPercent(hundredths: number): number {
  const rounded =
    hundredths >= 0
      ? Math.round(hundredths)
      : -Math.round(Math.abs(hundredths));
  return rounded / 100;
}
