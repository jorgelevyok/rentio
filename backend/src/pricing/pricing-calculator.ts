import {
  centsToMoney,
  isMoneyWithinRange,
  MAX_MONEY_CENTS,
  moneyToCents,
} from '../products/product-money.js';
import { calculateProfitability } from '../products/product-profitability.js';

export interface PriceCalculation {
  costPrice: number;
  desiredMargin: number;
  recommendedSalePrice: number;
  unitProfit: number;
  effectiveMargin: number;
  markup: number;
}

export function calculateRecommendedPrice(
  costPrice: string | number,
  desiredMargin: string | number,
): PriceCalculation {
  const costCents = moneyToCents(costPrice);
  const marginHundredths = percentToHundredths(desiredMargin);

  if (costCents === null || costCents <= 0) {
    throw new Error('Cost must be greater than zero');
  }

  if (
    marginHundredths === null ||
    marginHundredths < 0 ||
    marginHundredths >= 10000
  ) {
    throw new Error('Desired margin must be between 0 and 100 exclusive');
  }

  const denominator = 10000 - marginHundredths;
  const saleCents = ceilDiv(BigInt(costCents) * 10000n, BigInt(denominator));

  if (saleCents > MAX_MONEY_CENTS || !isMoneyWithinRange(saleCents)) {
    throw new Error('Recommended sale price exceeds the allowed range');
  }

  if (saleCents <= 0) {
    throw new Error('Recommended sale price must be greater than zero');
  }

  const recommendedSalePrice = centsToMoney(saleCents);
  const profitability = calculateProfitability(costPrice, recommendedSalePrice);

  return {
    costPrice: centsToMoney(costCents),
    desiredMargin: marginHundredths / 100,
    recommendedSalePrice,
    unitProfit: profitability.unitProfit,
    effectiveMargin: profitability.profitMargin,
    markup: calculateMarkup(costCents, saleCents),
  };
}

export function applyPercentageChange(
  salePrice: string | number,
  operation: 'INCREASE' | 'DECREASE',
  percentage: string | number,
): number {
  const saleCents = moneyToCents(salePrice);
  const percentHundredths = percentToHundredths(percentage);

  if (saleCents === null || saleCents <= 0) {
    throw new Error('Sale price must be greater than zero');
  }

  if (percentHundredths === null || percentHundredths <= 0) {
    throw new Error('Percentage must be greater than zero');
  }

  const factor =
    operation === 'INCREASE'
      ? 10000 + percentHundredths
      : 10000 - percentHundredths;

  if (factor <= 0) {
    throw new Error('Decrease percentage must be less than 100');
  }

  const nextCents = roundDiv(BigInt(saleCents) * BigInt(factor), 10000n);

  if (nextCents <= 0) {
    throw new Error('Resulting sale price must be greater than zero');
  }

  if (nextCents > MAX_MONEY_CENTS) {
    throw new Error('Resulting sale price exceeds the allowed range');
  }

  return centsToMoney(nextCents);
}

export function calculateMarkup(costCents: number, saleCents: number): number {
  if (costCents <= 0) {
    throw new Error('Cost must be greater than zero');
  }

  return roundPercent(((saleCents - costCents) * 10000) / costCents);
}

export function percentToHundredths(value: string | number): number | null {
  return moneyToCents(value);
}

function ceilDiv(numerator: bigint, denominator: bigint): number {
  return Number((numerator + denominator - 1n) / denominator);
}

function roundDiv(numerator: bigint, denominator: bigint): number {
  const half = denominator / 2n;
  if (numerator >= 0n) {
    return Number((numerator + half) / denominator);
  }

  return Number((numerator - half) / denominator);
}

function roundPercent(hundredthsOfPercent: number): number {
  const rounded =
    hundredthsOfPercent >= 0
      ? Math.round(hundredthsOfPercent)
      : -Math.round(Math.abs(hundredthsOfPercent));
  return rounded / 100;
}
