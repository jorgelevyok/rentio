import { centsToMoney, moneyToCents } from './product-money.js';

export interface ProductProfitability {
  unitProfit: number;
  profitMargin: number;
}

export function calculateProfitability(
  costPrice: string | number,
  salePrice: string | number,
): ProductProfitability {
  const costCents = moneyToCents(costPrice);
  const saleCents = moneyToCents(salePrice);

  if (costCents === null || saleCents === null) {
    throw new Error('Invalid monetary values for profitability calculation');
  }

  if (saleCents <= 0) {
    throw new Error('Sale price must be greater than zero');
  }

  const profitCents = saleCents - costCents;
  const unitProfit = centsToMoney(profitCents);
  const profitMargin = roundPercent((profitCents * 10000) / saleCents);

  return {
    unitProfit,
    profitMargin,
  };
}

function roundPercent(hundredthsOfPercent: number): number {
  const rounded =
    hundredthsOfPercent >= 0
      ? Math.round(hundredthsOfPercent)
      : -Math.round(Math.abs(hundredthsOfPercent));
  return rounded / 100;
}
