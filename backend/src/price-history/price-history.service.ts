import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { formatMoneyAmount, moneyToCents } from '../products/product-money.js';
import { UsersService } from '../users/users.service.js';
import type { PublicUser } from '../users/user.public.js';
import type { QueryPriceHistoryDto } from './dto/query-price-history.dto.js';
import type { PriceChangeType } from './price-change-type.js';
import { PriceHistory } from './price-history.entity.js';
import {
  monetaryChange,
  percentageChange,
  toHistoricalSnapshot,
} from './price-history.metrics.js';
import type {
  PaginatedPriceHistory,
  PublicPriceHistoryDetail,
  PublicPriceHistoryListItem,
} from './price-history.public.js';

const HISTORY_NOT_FOUND_MESSAGE = 'Registro histórico no encontrado';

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
  constructor(
    @InjectRepository(PriceHistory)
    private readonly historyRepository: Repository<PriceHistory>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly usersService: UsersService,
  ) {}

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

  async list(
    currentUser: PublicUser,
    query: QueryPriceHistoryDto,
  ): Promise<PaginatedPriceHistory> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();
    this.assertDateRange(query.dateFrom, query.dateTo);

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const builder = this.historyRepository
      .createQueryBuilder('history')
      .withDeleted()
      .innerJoinAndSelect('history.product', 'product')
      .where('history.userId = :userId', { userId });

    if (query.search) {
      builder.andWhere(
        "(product.name ILIKE :search ESCAPE '\\' OR product.sku ILIKE :search ESCAPE '\\')",
        { search: `%${escapeLike(query.search)}%` },
      );
    }

    if (query.productId) {
      builder.andWhere('product.publicId = :productPublicId', {
        productPublicId: query.productId,
      });
    }

    if (query.changeType) {
      builder.andWhere('history.changeType = :changeType', {
        changeType: query.changeType,
      });
    }

    if (query.batchId) {
      builder.andWhere('history.batchId = :batchId', {
        batchId: query.batchId,
      });
    }

    if (query.dateFrom) {
      builder.andWhere('history.createdAt >= :dateFrom', {
        dateFrom: utcDayStart(query.dateFrom),
      });
    }

    if (query.dateTo) {
      builder.andWhere('history.createdAt < :dateToExclusive', {
        dateToExclusive: utcNextDayStart(query.dateTo),
      });
    }

    builder
      .orderBy(
        'history.createdAt',
        query.sortOrder === 'asc' ? 'ASC' : 'DESC',
      )
      .addOrderBy('history.id', query.sortOrder === 'asc' ? 'ASC' : 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [rows, total] = await builder.getManyAndCount();

    return {
      data: rows.map(toPublicListItem),
      meta: {
        total,
        page,
        limit,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async findOne(
    currentUser: PublicUser,
    publicId: string,
  ): Promise<PublicPriceHistoryDetail> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();

    const history = await this.historyRepository
      .createQueryBuilder('history')
      .withDeleted()
      .innerJoinAndSelect('history.product', 'product')
      .where('history.publicId = :publicId', { publicId })
      .andWhere('history.userId = :userId', { userId })
      .getOne();

    if (!history) {
      throw new NotFoundException(HISTORY_NOT_FOUND_MESSAGE);
    }

    return toPublicDetail(history);
  }

  private assertDateRange(
    dateFrom: string | undefined,
    dateTo: string | undefined,
  ): void {
    if (dateFrom && !isUtcDate(dateFrom)) {
      throw new BadRequestException('La fecha desde es inválida');
    }

    if (dateTo && !isUtcDate(dateTo)) {
      throw new BadRequestException('La fecha hasta es inválida');
    }

    if (dateFrom && dateTo && dateFrom > dateTo) {
      throw new BadRequestException(
        'La fecha desde no puede ser posterior a la fecha hasta',
      );
    }
  }

  private async requireUserId(currentUser: PublicUser): Promise<number> {
    const user = await this.usersService.findByPublicId(currentUser.publicId);

    if (!user) {
      throw new NotFoundException(HISTORY_NOT_FOUND_MESSAGE);
    }

    return user.id;
  }

  private async ensureConnection(): Promise<void> {
    if (!this.dataSource.isInitialized) {
      await this.dataSource.initialize();
    }
  }
}

function toPublicListItem(history: PriceHistory): PublicPriceHistoryListItem {
  const previousCost = requireCents(history.previousCostPrice);
  const newCost = requireCents(history.newCostPrice);
  const previousSale = requireCents(history.previousSalePrice);
  const newSale = requireCents(history.newSalePrice);

  return {
    publicId: history.publicId,
    product: {
      publicId: history.product.publicId,
      name: history.product.name,
      sku: history.product.sku,
      deleted: history.product.deletedAt !== null,
    },
    previousCostPrice: previousCost / 100,
    newCostPrice: newCost / 100,
    previousSalePrice: previousSale / 100,
    newSalePrice: newSale / 100,
    salePriceChangePercent: percentageChange(
      history.previousSalePrice,
      history.newSalePrice,
    ),
    costChangedOnly: previousCost !== newCost && previousSale === newSale,
    changeType: history.changeType,
    batchId: history.batchId,
    createdAt: history.createdAt.toISOString(),
  };
}

function toPublicDetail(history: PriceHistory): PublicPriceHistoryDetail {
  const previous = toHistoricalSnapshot(
    history.previousCostPrice,
    history.previousSalePrice,
  );
  const next = toHistoricalSnapshot(history.newCostPrice, history.newSalePrice);

  return {
    publicId: history.publicId,
    product: {
      publicId: history.product.publicId,
      name: history.product.name,
      sku: history.product.sku,
      deleted: history.product.deletedAt !== null,
    },
    previousCostPrice: previous.costPrice,
    newCostPrice: next.costPrice,
    previousSalePrice: previous.salePrice,
    newSalePrice: next.salePrice,
    previousUnitProfit: previous.unitProfit,
    newUnitProfit: next.unitProfit,
    previousProfitMargin: previous.profitMargin,
    newProfitMargin: next.profitMargin,
    costPriceChange: monetaryChange(
      history.previousCostPrice,
      history.newCostPrice,
    ),
    salePriceChange: monetaryChange(
      history.previousSalePrice,
      history.newSalePrice,
    ),
    costPriceChangePercent: percentageChange(
      history.previousCostPrice,
      history.newCostPrice,
    ),
    salePriceChangePercent: percentageChange(
      history.previousSalePrice,
      history.newSalePrice,
    ),
    changeType: history.changeType,
    batchId: history.batchId,
    reason: history.reason,
    createdAt: history.createdAt.toISOString(),
  };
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

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function isUtcDate(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  );
}

function utcDayStart(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

function utcNextDayStart(date: string): Date {
  const start = utcDayStart(date);
  return new Date(start.getTime() + 24 * 60 * 60 * 1000);
}
