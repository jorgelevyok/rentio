const MONEY_PATTERN = /^-?\d+(?:\.\d{1,2})?$/;
export const MAX_MONEY_AMOUNT = 999_999_999_999.99;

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

  const normalized = value.trim().replace(',', '.');

  if (!MONEY_PATTERN.test(normalized)) {
    return null;
  }

  const negative = normalized.startsWith('-');
  const unsigned = negative ? normalized.slice(1) : normalized;
  const [wholePart, fractionPart = ''] = unsigned.split('.');
  const cents = Number(wholePart) * 100 + Number(fractionPart.padEnd(2, '0'));

  if (!Number.isSafeInteger(cents)) {
    return null;
  }

  return negative ? -cents : cents;
}

export function centsToMoney(cents: number): number {
  return cents / 100;
}

export function parseMoneyInput(value: string): number | null {
  const cents = moneyToCents(value);

  if (cents === null) {
    return null;
  }

  return centsToMoney(cents);
}

export function formatMoneyInput(value: number): string {
  const cents = moneyToCents(value);

  if (cents === null) {
    return '';
  }

  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(cents);
  const whole = Math.floor(absolute / 100);
  const fraction = String(absolute % 100).padStart(2, '0');
  return `${sign}${whole}.${fraction}`;
}

const currencyFormatter = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
});

const percentFormatter = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatCurrency(value: number): string {
  return currencyFormatter.format(value);
}

export function formatPercent(value: number): string {
  return `${percentFormatter.format(value)} %`;
}
