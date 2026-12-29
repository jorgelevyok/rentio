import { describe, expect, it } from 'vitest';
import { getInitials } from './initials.ts';

describe('getInitials', () => {
  it('uses the first letters of the first two names', () => {
    expect(getInitials('Jorge Levy')).toBe('JL');
  });

  it('falls back when the name is empty', () => {
    expect(getInitials('   ')).toBe('R');
  });
});
