import { describe, expect, it } from 'vitest';
import { calculateRecommendedPrice } from './pricing-calculator.ts';

describe('calculateRecommendedPrice', () => {
  it('keeps the cost when the desired margin is zero', () => {
    expect(calculateRecommendedPrice(100, 0)?.recommendedSalePrice).toBe(100);
  });

  it('calculates a positive margin and markup', () => {
    expect(calculateRecommendedPrice(80, 20)).toEqual({
      costPrice: 80,
      desiredMargin: 20,
      recommendedSalePrice: 100,
      unitProfit: 20,
      effectiveMargin: 20,
      markup: 25,
    });
  });

  it('rounds the recommended price up to the next cent', () => {
    expect(calculateRecommendedPrice(10, 30)?.recommendedSalePrice).toBe(14.29);
  });

  it('matches the audited calculator case of cost 1000 and margin 30', () => {
    expect(calculateRecommendedPrice(1000, 30)).toEqual({
      costPrice: 1000,
      desiredMargin: 30,
      recommendedSalePrice: 1428.58,
      unitProfit: 428.58,
      effectiveMargin: 30,
      markup: 42.86,
    });
  });

  it('rejects invalid calculator inputs', () => {
    expect(calculateRecommendedPrice(0, 20)).toBeNull();
    expect(calculateRecommendedPrice(-5, 20)).toBeNull();
    expect(calculateRecommendedPrice(10, 100)).toBeNull();
  });
});
