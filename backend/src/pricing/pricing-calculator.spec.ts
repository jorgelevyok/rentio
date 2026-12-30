import {
  applyPercentageChange,
  calculateRecommendedPrice,
} from './pricing-calculator.js';

describe('calculateRecommendedPrice', () => {
  it('keeps the cost as sale price when the desired margin is zero', () => {
    expect(calculateRecommendedPrice(100, 0)).toEqual({
      costPrice: 100,
      desiredMargin: 0,
      recommendedSalePrice: 100,
      unitProfit: 0,
      effectiveMargin: 0,
      markup: 0,
    });
  });

  it('calculates a recommended price from a positive margin', () => {
    expect(calculateRecommendedPrice(80, 20)).toEqual({
      costPrice: 80,
      desiredMargin: 20,
      recommendedSalePrice: 100,
      unitProfit: 20,
      effectiveMargin: 20,
      markup: 25,
    });
  });

  it('supports a margin close to 100 percent', () => {
    const result = calculateRecommendedPrice(1, 99.99);

    expect(result.recommendedSalePrice).toBe(10000);
    expect(result.effectiveMargin).toBe(99.99);
  });

  it('rejects a margin equal to or greater than 100 percent', () => {
    expect(() => calculateRecommendedPrice(10, 100)).toThrow();
    expect(() => calculateRecommendedPrice(10, 120)).toThrow();
  });

  it('rejects a zero or negative cost', () => {
    expect(() => calculateRecommendedPrice(0, 20)).toThrow();
    expect(() => calculateRecommendedPrice(-10, 20)).toThrow();
  });

  it('supports decimal costs and margins', () => {
    const result = calculateRecommendedPrice(10.5, 33.33);

    expect(result.costPrice).toBe(10.5);
    expect(result.desiredMargin).toBe(33.33);
    expect(result.recommendedSalePrice).toBeGreaterThan(10.5);
  });

  it('rounds the recommended price up to the next cent', () => {
    const result = calculateRecommendedPrice(10, 30);

    expect(result.recommendedSalePrice).toBe(14.29);
    expect(result.effectiveMargin).toBeGreaterThanOrEqual(30);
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

  it('rejects results outside NUMERIC(14,2)', () => {
    expect(() => calculateRecommendedPrice(999999999999.99, 50)).toThrow();
  });

  it('rejects NaN and Infinity', () => {
    expect(() => calculateRecommendedPrice(Number.NaN, 20)).toThrow();
    expect(() =>
      calculateRecommendedPrice(10, Number.POSITIVE_INFINITY),
    ).toThrow();
  });
});

describe('applyPercentageChange', () => {
  it('increases a sale price by a percentage', () => {
    expect(applyPercentageChange(100, 'INCREASE', 10)).toBe(110);
  });

  it('decreases a sale price by a percentage', () => {
    expect(applyPercentageChange(100, 'DECREASE', 10)).toBe(90);
  });

  it('matches the audited bulk percentage cases', () => {
    expect(applyPercentageChange(8000, 'INCREASE', 15)).toBe(9200);
    expect(applyPercentageChange(8000, 'DECREASE', 20)).toBe(6400);
  });
});
