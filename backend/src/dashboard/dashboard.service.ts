import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { parseStoredMoney } from '../products/product-money.js';
import { calculateProfitability } from '../products/product-profitability.js';
import { roundMetric } from '../price-history/price-history.metrics.js';
import { UsersService } from '../users/users.service.js';
import type { PublicUser } from '../users/user.public.js';
import {
  CATEGORY_MARGIN_CHART_LIMIT,
  LOW_MARGIN_PRODUCT_LIMIT,
  LOW_MARGIN_THRESHOLD,
  type DashboardPeriod,
} from './dashboard.constants.js';
import type {
  CategoryMarginItem,
  DailyPriceUpdate,
  DashboardAnalytics,
  DashboardSummary,
  LowMarginProductItem,
} from './dashboard.public.js';
import type { QueryAnalyticsDto } from './dto/query-analytics.dto.js';

const USER_NOT_FOUND_MESSAGE = 'Usuario no encontrado';

@Injectable()
export class DashboardService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly usersService: UsersService,
  ) {}

  async getSummary(currentUser: PublicUser): Promise<DashboardSummary> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();

    const [counts] = await this.dataSource.query(
      `
        SELECT
          COUNT(*) FILTER (WHERE deleted_at IS NULL)::int AS total_products,
          COUNT(*) FILTER (
            WHERE deleted_at IS NULL AND is_active = true
          )::int AS active_products,
          COUNT(*) FILTER (
            WHERE deleted_at IS NULL AND is_active = false
          )::int AS inactive_products
        FROM products
        WHERE user_id = $1
      `,
      [userId],
    );

    const [metrics] = await this.dataSource.query(
      `
        SELECT
          AVG(((sale_price - cost_price) / sale_price) * 100) AS average_margin,
          AVG(sale_price - cost_price) AS average_unit_profit,
          COUNT(*) FILTER (
            WHERE ((sale_price - cost_price) / sale_price) * 100 < $2
          )::int AS low_margin_products,
          COUNT(*) FILTER (WHERE sale_price < cost_price)::int
            AS negative_margin_products,
          COUNT(*) FILTER (
            WHERE ((sale_price - cost_price) / sale_price) * 100 >= $2
          )::int AS healthy_products,
          COUNT(*) FILTER (
            WHERE ((sale_price - cost_price) / sale_price) * 100 >= 0
              AND ((sale_price - cost_price) / sale_price) * 100 < $2
          )::int AS low_products
        FROM products
        WHERE user_id = $1
          AND deleted_at IS NULL
          AND is_active = true
      `,
      [userId, LOW_MARGIN_THRESHOLD],
    );

    const [categories] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM categories WHERE user_id = $1`,
      [userId],
    );

    const categoryRows: Array<{
      public_id: string;
      name: string;
      active_products: number;
      average_margin: string;
    }> = await this.dataSource.query(
      `
        SELECT
          category.public_id,
          category.name,
          COUNT(product.id)::int AS active_products,
          AVG(((product.sale_price - product.cost_price) / product.sale_price) * 100)
            AS average_margin
        FROM categories category
        INNER JOIN products product
          ON product.category_id = category.id
         AND product.user_id = category.user_id
        WHERE category.user_id = $1
          AND product.deleted_at IS NULL
          AND product.is_active = true
        GROUP BY category.id
        ORDER BY category.name ASC, category.id ASC
      `,
      [userId],
    );

    const lowMarginRows: Array<{
      public_id: string;
      name: string;
      category_public_id: string;
      category_name: string;
      cost_price: string;
      sale_price: string;
    }> = await this.dataSource.query(
      `
        SELECT
          product.public_id,
          product.name,
          category.public_id AS category_public_id,
          category.name AS category_name,
          product.cost_price,
          product.sale_price
        FROM products product
        INNER JOIN categories category ON category.id = product.category_id
        WHERE product.user_id = $1
          AND product.deleted_at IS NULL
          AND product.is_active = true
          AND ((product.sale_price - product.cost_price) / product.sale_price) * 100 < $2
        ORDER BY
          ((product.sale_price - product.cost_price) / product.sale_price) * 100 ASC,
          product.name ASC,
          product.id ASC
        LIMIT $3
      `,
      [userId, LOW_MARGIN_THRESHOLD, LOW_MARGIN_PRODUCT_LIMIT],
    );

    const activeProducts = Number(counts.active_products);
    const categoryItems = categoryRows.map(toCategoryMargin);
    const truncated = categoryItems.length > CATEGORY_MARGIN_CHART_LIMIT;

    return {
      totalProducts: Number(counts.total_products),
      activeProducts,
      inactiveProducts: Number(counts.inactive_products),
      averageMargin:
        activeProducts === 0 ? null : roundMetric(Number(metrics.average_margin)),
      averageUnitProfit:
        activeProducts === 0
          ? null
          : roundMetric(Number(metrics.average_unit_profit)),
      lowMarginProducts: Number(metrics.low_margin_products ?? 0),
      negativeMarginProducts: Number(metrics.negative_margin_products ?? 0),
      totalCategories: Number(categories.total),
      lowMarginThreshold: LOW_MARGIN_THRESHOLD,
      profitabilityDistribution: {
        healthy: Number(metrics.healthy_products ?? 0),
        low: Number(metrics.low_products ?? 0),
        negative: Number(metrics.negative_margin_products ?? 0),
      },
      categoryMargins: {
        items: truncated
          ? categoryItems.slice(0, CATEGORY_MARGIN_CHART_LIMIT)
          : categoryItems,
        total: categoryItems.length,
        truncated,
        limit: CATEGORY_MARGIN_CHART_LIMIT,
      },
      lowMarginProductItems: lowMarginRows.map(toLowMarginProduct),
    };
  }

  async getAnalytics(
    currentUser: PublicUser,
    query: QueryAnalyticsDto,
  ): Promise<DashboardAnalytics> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();

    const periodDays = query.period ?? 30;
    const range = utcPeriodRange(periodDays);
    const rows: Array<{
      date: string | Date;
      total: number;
      manual: number;
      calculator: number;
      bulk_update: number;
    }> = await this.dataSource.query(
      `
        SELECT
          to_char(day::date, 'YYYY-MM-DD') AS date,
          COUNT(history.id)::int AS total,
          COUNT(history.id) FILTER (WHERE history.change_type = 'MANUAL')::int
            AS manual,
          COUNT(history.id) FILTER (WHERE history.change_type = 'CALCULATOR')::int
            AS calculator,
          COUNT(history.id) FILTER (WHERE history.change_type = 'BULK_UPDATE')::int
            AS bulk_update
        FROM generate_series($2::date, $3::date, interval '1 day') AS day
        LEFT JOIN price_history history
          ON history.user_id = $1
         AND (history.created_at AT TIME ZONE 'UTC')::date = day::date
        GROUP BY day
        ORDER BY day ASC
      `,
      [userId, range.startDate, range.endDate],
    );

    return {
      periodDays,
      startDate: range.startDate,
      endDate: range.endDate,
      timezone: 'UTC',
      grouping: 'utc-day',
      updatesByDate: rows.map(toDailyUpdate),
    };
  }

  private async requireUserId(currentUser: PublicUser): Promise<number> {
    const user = await this.usersService.findByPublicId(currentUser.publicId);

    if (!user) {
      throw new NotFoundException(USER_NOT_FOUND_MESSAGE);
    }

    return user.id;
  }

  private async ensureConnection(): Promise<void> {
    if (!this.dataSource.isInitialized) {
      await this.dataSource.initialize();
    }
  }
}

function toCategoryMargin(row: {
  public_id: string;
  name: string;
  active_products: number;
  average_margin: string;
}): CategoryMarginItem {
  return {
    publicId: row.public_id,
    name: row.name,
    activeProducts: Number(row.active_products),
    averageMargin: roundMetric(Number(row.average_margin)),
  };
}

function toLowMarginProduct(row: {
  public_id: string;
  name: string;
  category_public_id: string;
  category_name: string;
  cost_price: string;
  sale_price: string;
}): LowMarginProductItem {
  const costPrice = parseStoredMoney(row.cost_price);
  const salePrice = parseStoredMoney(row.sale_price);
  const profitability = calculateProfitability(costPrice, salePrice);

  return {
    publicId: row.public_id,
    name: row.name,
    category: {
      publicId: row.category_public_id,
      name: row.category_name,
    },
    costPrice,
    salePrice,
    unitProfit: profitability.unitProfit,
    profitMargin: profitability.profitMargin,
  };
}

function toDailyUpdate(row: {
  date: string | Date;
  total: number;
  manual: number;
  calculator: number;
  bulk_update: number;
}): DailyPriceUpdate {
  return {
    date: typeof row.date === 'string' ? row.date : row.date.toISOString().slice(0, 10),
    total: Number(row.total),
    manual: Number(row.manual),
    calculator: Number(row.calculator),
    bulkUpdate: Number(row.bulk_update),
  };
}

function utcPeriodRange(periodDays: DashboardPeriod): {
  startDate: string;
  endDate: string;
} {
  const now = new Date();
  const end = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const start = end - (periodDays - 1) * 24 * 60 * 60 * 1000;

  return {
    startDate: new Date(start).toISOString().slice(0, 10),
    endDate: new Date(end).toISOString().slice(0, 10),
  };
}
