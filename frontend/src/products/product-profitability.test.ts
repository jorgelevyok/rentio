import { describe, expect, it } from 'vitest';
import { parseMoneyInput } from './product-money.ts';
import { calculateProfitability } from './product-profitability.ts';

describe('calculateProfitability', () => {
  it('matches the backend formulas and rounding', () => {
    expect(calculateProfitability(80, 100)).toEqual({
      unitProfit: 20,
      profitMargin: 20,
    });
    expect(calculateProfitability(50, 50)).toEqual({
      unitProfit: 0,
      profitMargin: 0,
    });
    expect(calculateProfitability(120, 100)).toEqual({
      unitProfit: -20,
      profitMargin: -20,
    });
    expect(calculateProfitability(0, 75.5)).toEqual({
      unitProfit: 75.5,
      profitMargin: 100,
    });
    expect(calculateProfitability('10.50', '15.75')).toEqual({
      unitProfit: 5.25,
      profitMargin: 33.33,
    });
    expect(calculateProfitability(6000, 10000)).toEqual({
      unitProfit: 4000,
      profitMargin: 40,
    });
    expect(calculateProfitability(1500, 1200)).toEqual({
      unitProfit: -300,
      profitMargin: -25,
    });
  });

  it('does not treat empty monetary fields as valid values', () => {
    expect(parseMoneyInput('')).toBeNull();
    expect(parseMoneyInput('   ')).toBeNull();
    expect(calculateProfitability('', '10')).toBeNull();
    expect(parseMoneyInput('0')).toBe(0);
    expect(parseMoneyInput('10,50')).toBe(10.5);
  });
});
