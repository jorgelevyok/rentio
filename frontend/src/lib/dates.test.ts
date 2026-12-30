import { describe, expect, it } from 'vitest';
import { formatUtcDay, formatUtcDayLong } from './dates.ts';

describe('dates', () => {
  it('formats UTC calendar days without shifting the date', () => {
    expect(formatUtcDay('2026-12-30')).toBe('30/12');
    expect(formatUtcDayLong('2026-12-30')).toBe('30/12/2026');
  });
});
