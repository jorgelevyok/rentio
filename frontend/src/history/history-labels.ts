import type { PriceChangeType } from '../api/price-history.ts';

export function changeTypeLabel(changeType: PriceChangeType): string {
  switch (changeType) {
    case 'MANUAL':
      return 'Manual';
    case 'CALCULATOR':
      return 'Calculadora';
    case 'BULK_UPDATE':
      return 'Actualización masiva';
  }
}

export function changeTypeVariant(
  changeType: PriceChangeType,
): 'info' | 'success' | 'warning' {
  switch (changeType) {
    case 'MANUAL':
      return 'info';
    case 'CALCULATOR':
      return 'success';
    case 'BULK_UPDATE':
      return 'warning';
  }
}
