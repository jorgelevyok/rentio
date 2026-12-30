import { centsToMoney, moneyToCents } from '../products/product-money.ts';
import { calculateProfitability } from '../products/product-profitability.ts';

const MAX_MONEY_CENTS = 99_999_999_999_999;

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
): PriceCalculation | null {
  const costCents = moneyToCents(costPrice);
  const marginHundredths = moneyToCents(desiredMargin);

  if (
    costCents === null ||
    costCents <= 0 ||
    marginHundredths === null ||
    marginHundredths < 0 ||
    marginHundredths >= 10000
  ) {
    return null;
  }

  const denominator = 10000 - marginHundredths;
  const saleCents = Number(
    (BigInt(costCents) * 10000n + BigInt(denominator) - 1n) /
      BigInt(denominator),
  );

  if (saleCents <= 0 || saleCents > MAX_MONEY_CENTS) {
    return null;
  }

  const recommendedSalePrice = centsToMoney(saleCents);
  const profitability = calculateProfitability(costPrice, recommendedSalePrice);

  if (!profitability) {
    return null;
  }

  return {
    costPrice: centsToMoney(costCents),
    desiredMargin: marginHundredths / 100,
    recommendedSalePrice,
    unitProfit: profitability.unitProfit,
    effectiveMargin: profitability.profitMargin,
    markup: roundPercent(((saleCents - costCents) * 10000) / costCents),
  };
}

function roundPercent(hundredthsOfPercent: number): number {
  const rounded =
    hundredthsOfPercent >= 0
      ? Math.round(hundredthsOfPercent)
      : -Math.round(Math.abs(hundredthsOfPercent));
  return rounded / 100;
}
