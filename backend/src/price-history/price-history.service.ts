import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { formatMoneyAmount, moneyToCents } from '../products/product-money.js';
import type { PriceChangeType } from './price-change-type.js';
import { PriceHistory } from './price-history.entity.js';

export interface RecordPriceChangeInput {
  userId: number;
  productId: number;
  previousCostPrice: string | number;
  newCostPrice: string | number;
  previousSalePrice: string | number;
  newSalePrice: string | number;
  changeType: PriceChangeType;
  batchId?: string | null;
  reason?: string | null;
}

@Injectable()
export class PriceHistoryService {
  async recordIfChanged(
    manager: EntityManager,
    input: RecordPriceChangeInput,
  ): Promise<boolean> {
    const previousCost = requireCents(input.previousCostPrice);
    const newCost = requireCents(input.newCostPrice);
    const previousSale = requireCents(input.previousSalePrice);
    const newSale = requireCents(input.newSalePrice);

    if (previousCost === newCost && previousSale === newSale) {
      return false;
    }

    const history = manager.create(PriceHistory, {
      userId: input.userId,
      productId: input.productId,
      previousCostPrice: formatMoneyAmount(previousCost),
      newCostPrice: formatMoneyAmount(newCost),
      previousSalePrice: formatMoneyAmount(previousSale),
      newSalePrice: formatMoneyAmount(newSale),
      changeType: input.changeType,
      batchId: input.batchId ?? null,
      reason: normalizeReason(input.reason),
    });

    await manager.save(history);
    return true;
  }
}

function requireCents(value: string | number): number {
  const cents = moneyToCents(value);

  if (cents === null) {
    throw new Error('Invalid monetary value for price history');
  }

  return cents;
}

function normalizeReason(reason: string | null | undefined): string | null {
  if (reason === undefined || reason === null) {
    return null;
  }

  const trimmed = reason.trim();
  return trimmed.length > 0 ? trimmed : null;
}
