import {
  monetaryChange,
  percentageChange,
  toHistoricalSnapshot,
} from './price-history.metrics.js';

describe('price history metrics', () => {
  it('calculates historical profitability from stored prices', () => {
    expect(toHistoricalSnapshot('80.00', '100.00')).toEqual({
      costPrice: 80,
      salePrice: 100,
      unitProfit: 20,
      profitMargin: 20,
    });
  });

  it('returns monetary differences', () => {
    expect(monetaryChange(80, 90)).toBe(10);
    expect(monetaryChange(100, 90)).toBe(-10);
  });

  it('returns null percentage change when the previous value is zero', () => {
    expect(percentageChange(0, 10)).toBeNull();
  });

  it('calculates percentage changes from a previous non-zero value', () => {
    expect(percentageChange(100, 110)).toBe(10);
    expect(percentageChange(100, 90)).toBe(-10);
  });
});
