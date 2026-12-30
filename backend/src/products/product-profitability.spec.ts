import { calculateProfitability } from './product-profitability.js';
import { moneyToCents } from './product-money.js';

describe('calculateProfitability', () => {
  it('calculates a positive margin from sale price', () => {
    expect(calculateProfitability(80, 100)).toEqual({
      unitProfit: 20,
      profitMargin: 20,
    });
  });

  it('matches the audited profitability cases', () => {
    expect(calculateProfitability(6000, 10000)).toEqual({
      unitProfit: 4000,
      profitMargin: 40,
    });
    expect(calculateProfitability(1500, 1200)).toEqual({
      unitProfit: -300,
      profitMargin: -25,
    });
  });

  it('calculates a zero margin when cost equals sale price', () => {
    expect(calculateProfitability(50, 50)).toEqual({
      unitProfit: 0,
      profitMargin: 0,
    });
  });

  it('calculates a negative margin when sale price is below cost', () => {
    expect(calculateProfitability(120, 100)).toEqual({
      unitProfit: -20,
      profitMargin: -20,
    });
  });

  it('supports a zero cost with a 100 percent margin', () => {
    expect(calculateProfitability(0, 75.5)).toEqual({
      unitProfit: 75.5,
      profitMargin: 100,
    });
  });

  it('keeps two-decimal precision for decimal amounts', () => {
    expect(calculateProfitability('10.50', '15.75')).toEqual({
      unitProfit: 5.25,
      profitMargin: 33.33,
    });
  });

  it('handles large monetary values within NUMERIC(14,2)', () => {
    expect(
      calculateProfitability('999999999999.98', '999999999999.99'),
    ).toEqual({
      unitProfit: 0.01,
      profitMargin: 0,
    });
  });

  it('accepts PostgreSQL numeric strings without concatenation errors', () => {
    expect(calculateProfitability('20.00', '25.00')).toEqual({
      unitProfit: 5,
      profitMargin: 20,
    });
  });

  it('rejects invalid monetary inputs', () => {
    expect(() => calculateProfitability(Number.NaN, 10)).toThrow();
    expect(() =>
      calculateProfitability(10, Number.POSITIVE_INFINITY),
    ).toThrow();
    expect(() => calculateProfitability('abc', 10)).toThrow();
    expect(() => calculateProfitability(10, 0)).toThrow();
    expect(moneyToCents('10.999')).toBeNull();
    expect(moneyToCents('')).toBeNull();
  });
});
