export const MONEY_PRECISION = 14;
export const MONEY_SCALE = 2;
export const MAX_MONEY_CENTS = 99_999_999_999_999;
export const MAX_MONEY_AMOUNT = 999_999_999_999.99;

const MONEY_PATTERN = /^-?\d+(?:\.\d{1,2})?$/;

export function moneyToCents(value: string | number): number | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return null;
    }

    const scaled = value * 100;
    const cents = Math.round(scaled);

    if (Math.abs(scaled - cents) > 1e-8 || !Number.isSafeInteger(cents)) {
      return null;
    }

    return cents;
  }

  const trimmed = value.trim();

  if (!MONEY_PATTERN.test(trimmed)) {
    return null;
  }

  const negative = trimmed.startsWith('-');
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [wholePart, fractionPart = ''] = unsigned.split('.');
  const cents =
    Number(wholePart) * 100 + Number(fractionPart.padEnd(MONEY_SCALE, '0'));

  if (!Number.isSafeInteger(cents)) {
    return null;
  }

  return negative ? -cents : cents;
}

export function centsToMoney(cents: number): number {
  return cents / 100;
}

export function formatMoneyAmount(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(cents);
  const whole = Math.floor(absolute / 100);
  const fraction = String(absolute % 100).padStart(MONEY_SCALE, '0');
  return `${sign}${whole}.${fraction}`;
}

export function parseStoredMoney(value: string | number): number {
  const cents = moneyToCents(value);

  if (cents === null) {
    throw new Error('Invalid stored monetary value');
  }

  return centsToMoney(cents);
}

export function isMoneyWithinRange(cents: number): boolean {
  return Math.abs(cents) <= MAX_MONEY_CENTS;
}
