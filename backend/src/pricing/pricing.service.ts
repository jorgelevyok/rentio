import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { Category } from '../categories/category.entity.js';
import { PriceHistoryService } from '../price-history/price-history.service.js';
import {
  formatMoneyAmount,
  moneyToCents,
  parseStoredMoney,
} from '../products/product-money.js';
import { calculateProfitability } from '../products/product-profitability.js';
import { Product } from '../products/product.entity.js';
import { UsersService } from '../users/users.service.js';
import type { PublicUser } from '../users/user.public.js';
import type { ApplyPriceDto } from './dto/apply-price.dto.js';
import type { BulkApplyDto } from './dto/bulk-apply.dto.js';
import {
  MAX_BULK_PRODUCTS,
  type BulkPreviewDto,
} from './dto/bulk-preview.dto.js';
import type { CalculatePriceDto } from './dto/calculate-price.dto.js';
import {
  applyPercentageChange,
  calculateRecommendedPrice,
} from './pricing-calculator.js';
import {
  PREVIEW_TTL_MS,
  signPreviewToken,
  verifyPreviewToken,
  type PreviewTokenPayload,
} from './pricing-preview-token.js';
import type {
  ApplyPriceResult,
  BulkApplyResult,
  BulkPreviewItem,
  BulkPreviewResult,
  PriceCalculationResult,
} from './pricing.public.js';

const PRODUCT_NOT_FOUND_MESSAGE = 'Producto no encontrado';
const CATEGORY_NOT_FOUND_MESSAGE = 'Categoría no encontrada';
const STALE_PRODUCT_MESSAGE = 'El producto cambió. Realizá un nuevo cálculo.';
const STALE_PREVIEW_MESSAGE =
  'La vista previa está desactualizada. Generá una nueva simulación.';
const EXPIRED_PREVIEW_MESSAGE =
  'La vista previa expiró. Generá una nueva simulación.';
const INVALID_PREVIEW_MESSAGE = 'La referencia de vista previa es inválida';

@Injectable()
export class PricingService {
  constructor(
    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly usersService: UsersService,
    private readonly priceHistoryService: PriceHistoryService,
    private readonly configService: ConfigService,
  ) {}

  async calculate(
    currentUser: PublicUser,
    dto: CalculatePriceDto,
  ): Promise<PriceCalculationResult> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();

    if (dto.productId) {
      await this.requireOwnedProduct(userId, dto.productId);
    }

    return this.computeRecommendedPrice(dto.costPrice, dto.desiredMargin);
  }

  async apply(
    currentUser: PublicUser,
    dto: ApplyPriceDto,
  ): Promise<ApplyPriceResult> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();

    const updated = await this.dataSource.transaction(async (manager) => {
      const product = await this.lockOwnedProduct(
        manager,
        userId,
        dto.productId,
      );

      this.assertExpectedProductState(product, dto);

      const calculation = this.computeRecommendedPrice(
        product.costPrice,
        dto.desiredMargin,
      );
      const nextSalePrice = toStoredMoney(calculation.recommendedSalePrice);
      const previousSalePrice = product.salePrice;
      const previousCostPrice = product.costPrice;

      if (moneyEquals(previousSalePrice, nextSalePrice)) {
        return { product, applied: false };
      }

      product.salePrice = nextSalePrice;
      await manager.save(product);
      await this.priceHistoryService.recordIfChanged(manager, {
        userId,
        productId: product.id,
        previousCostPrice,
        newCostPrice: previousCostPrice,
        previousSalePrice,
        newSalePrice: nextSalePrice,
        changeType: 'CALCULATOR',
        reason: dto.reason,
      });

      return { product, applied: true };
    });

    const costPrice = parseStoredMoney(updated.product.costPrice);
    const salePrice = parseStoredMoney(updated.product.salePrice);
    const profitability = calculateProfitability(costPrice, salePrice);

    return {
      product: {
        publicId: updated.product.publicId,
        costPrice,
        salePrice,
        unitProfit: profitability.unitProfit,
        profitMargin: profitability.profitMargin,
        updatedAt: updated.product.updatedAt.toISOString(),
      },
      applied: updated.applied,
    };
  }

  async previewBulk(
    currentUser: PublicUser,
    dto: BulkPreviewDto,
  ): Promise<BulkPreviewResult> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();
    this.assertBulkSelection(dto);
    this.assertBulkPercentage(dto);

    const products = await this.findBulkProducts(userId, dto);
    const items = products.map((product) =>
      this.toPreviewItem(product, dto.operation, dto.percentage),
    );
    const expiresAt = Date.now() + PREVIEW_TTL_MS;
    const payload: PreviewTokenPayload = {
      v: 1,
      userPublicId: currentUser.publicId,
      scope: dto.scope,
      categoryId: dto.scope === 'CATEGORY' ? (dto.categoryId ?? null) : null,
      productIds:
        dto.scope === 'PRODUCTS' ? uniqueIds(dto.productIds ?? []) : null,
      operation: dto.operation,
      percentage: dto.percentage,
      reason: normalizeReason(dto.reason),
      expiresAt,
      items: products.map((product) => ({
        publicId: product.publicId,
        costPrice: toStoredMoney(product.costPrice),
        salePrice: toStoredMoney(product.salePrice),
        updatedAt: product.updatedAt.toISOString(),
        categoryPublicId: product.category.publicId,
        isActive: product.isActive,
      })),
    };

    return {
      previewToken: signPreviewToken(payload, this.previewSecret()),
      expiresAt: new Date(expiresAt).toISOString(),
      selectedCount: items.length,
      changingCount: items.filter((item) => item.willChange).length,
      negativeMarginCount: items.filter((item) => item.newMargin < 0).length,
      items,
    };
  }

  async applyBulk(
    currentUser: PublicUser,
    dto: BulkApplyDto,
  ): Promise<BulkApplyResult> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();

    const payload = verifyPreviewToken(dto.previewToken, this.previewSecret());

    if (!payload) {
      throw new BadRequestException(INVALID_PREVIEW_MESSAGE);
    }

    if (payload.userPublicId !== currentUser.publicId) {
      throw new NotFoundException(INVALID_PREVIEW_MESSAGE);
    }

    if (payload.expiresAt <= Date.now()) {
      throw new ConflictException(EXPIRED_PREVIEW_MESSAGE);
    }

    const batchId = randomUUID();
    const updatedAt = new Date();

    const result = await this.dataSource.transaction(async (manager) => {
      const products = await this.lockPreviewProducts(
        manager,
        userId,
        payload.items.map((item) => item.publicId),
      );

      this.assertPreviewStillValid(payload, products);

      let updatedCount = 0;
      let unchangedCount = 0;

      for (const product of products) {
        const nextSalePrice = toStoredMoney(
          this.computeBulkSalePrice(
            product.salePrice,
            payload.operation,
            payload.percentage,
          ),
        );

        if (moneyEquals(product.salePrice, nextSalePrice)) {
          unchangedCount += 1;
          continue;
        }

        const previousCostPrice = product.costPrice;
        const previousSalePrice = product.salePrice;
        product.salePrice = nextSalePrice;
        await manager.save(product);
        await this.priceHistoryService.recordIfChanged(manager, {
          userId,
          productId: product.id,
          previousCostPrice,
          newCostPrice: previousCostPrice,
          previousSalePrice,
          newSalePrice: nextSalePrice,
          changeType: 'BULK_UPDATE',
          batchId,
          reason: payload.reason,
        });
        updatedCount += 1;
      }

      return { updatedCount, unchangedCount };
    });

    return {
      batchId,
      updatedCount: result.updatedCount,
      unchangedCount: result.unchangedCount,
      updatedAt: updatedAt.toISOString(),
    };
  }

  private toPreviewItem(
    product: Product,
    operation: BulkPreviewDto['operation'],
    percentage: number,
  ): BulkPreviewItem {
    const costPrice = parseStoredMoney(product.costPrice);
    const currentSalePrice = parseStoredMoney(product.salePrice);
    const newSalePrice = this.computeBulkSalePrice(
      product.salePrice,
      operation,
      percentage,
    );
    const currentProfit = calculateProfitability(costPrice, currentSalePrice);
    const newProfit = calculateProfitability(costPrice, newSalePrice);
    const currentCents = requireCents(currentSalePrice);
    const newCents = requireCents(newSalePrice);

    return {
      publicId: product.publicId,
      name: product.name,
      sku: product.sku,
      category: {
        publicId: product.category.publicId,
        name: product.category.name,
      },
      costPrice,
      currentSalePrice,
      newSalePrice,
      currentMargin: currentProfit.profitMargin,
      newMargin: newProfit.profitMargin,
      monetaryChange: (newCents - currentCents) / 100,
      percentageChange: roundPercent(
        ((newCents - currentCents) * 10000) / currentCents,
      ),
      expectedUpdatedAt: product.updatedAt.toISOString(),
      willChange: currentCents !== newCents,
    };
  }

  private async findBulkProducts(
    userId: number,
    dto: BulkPreviewDto,
  ): Promise<Product[]> {
    const builder = this.productsRepository
      .createQueryBuilder('product')
      .innerJoinAndSelect('product.category', 'category')
      .where('product.userId = :userId', { userId })
      .andWhere('product.isActive = true')
      .orderBy('product.id', 'ASC');

    if (dto.scope === 'CATEGORY') {
      const category = await this.requireOwnedCategory(
        userId,
        dto.categoryId ?? '',
      );
      builder.andWhere('product.categoryId = :categoryId', {
        categoryId: category.id,
      });
    }

    if (dto.scope === 'PRODUCTS') {
      const productIds = uniqueIds(dto.productIds ?? []);
      builder.andWhere('product.publicId IN (:...productIds)', { productIds });
    }

    const products = await builder.getMany();

    if (dto.scope === 'PRODUCTS') {
      const requested = uniqueIds(dto.productIds ?? []);
      if (products.length !== requested.length) {
        throw new NotFoundException(PRODUCT_NOT_FOUND_MESSAGE);
      }
    }

    if (products.length === 0) {
      throw new BadRequestException('No hay productos activos para actualizar');
    }

    if (products.length > MAX_BULK_PRODUCTS) {
      throw new BadRequestException(
        'La selección supera el máximo de 500 productos. Elegí una selección más pequeña.',
      );
    }

    return products;
  }

  private async lockPreviewProducts(
    manager: EntityManager,
    userId: number,
    publicIds: string[],
  ): Promise<Product[]> {
    if (publicIds.length === 0) {
      throw new ConflictException(STALE_PREVIEW_MESSAGE);
    }

    const products = await manager
      .createQueryBuilder(Product, 'product')
      .setLock('pessimistic_write')
      .where('product.userId = :userId', { userId })
      .andWhere('product.publicId IN (:...publicIds)', { publicIds })
      .orderBy('product.id', 'ASC')
      .getMany();

    if (products.length !== publicIds.length) {
      throw new ConflictException(STALE_PREVIEW_MESSAGE);
    }

    const categoryIds = [
      ...new Set(products.map((product) => product.categoryId)),
    ];
    const categories = await manager.find(Category, {
      where: { id: In(categoryIds), userId },
    });
    const categoriesById = new Map(
      categories.map((category) => [category.id, category]),
    );

    for (const product of products) {
      const category = categoriesById.get(product.categoryId);

      if (!category) {
        throw new ConflictException(STALE_PREVIEW_MESSAGE);
      }

      product.category = category;
    }

    return products;
  }

  private assertPreviewStillValid(
    payload: PreviewTokenPayload,
    products: Product[],
  ): void {
    const byPublicId = new Map(
      products.map((product) => [product.publicId, product]),
    );

    for (const item of payload.items) {
      const product = byPublicId.get(item.publicId);

      if (
        !product ||
        !product.isActive ||
        product.category.publicId !== item.categoryPublicId ||
        !moneyEquals(product.costPrice, item.costPrice) ||
        !moneyEquals(product.salePrice, item.salePrice) ||
        product.updatedAt.toISOString() !== item.updatedAt
      ) {
        throw new ConflictException(STALE_PREVIEW_MESSAGE);
      }

      if (
        payload.scope === 'CATEGORY' &&
        product.category.publicId !== payload.categoryId
      ) {
        throw new ConflictException(STALE_PREVIEW_MESSAGE);
      }
    }
  }

  private assertExpectedProductState(
    product: Product,
    dto: ApplyPriceDto,
  ): void {
    if (
      !moneyEquals(product.costPrice, dto.expectedCostPrice) ||
      !moneyEquals(product.salePrice, dto.expectedSalePrice) ||
      product.updatedAt.toISOString() !== dto.expectedUpdatedAt
    ) {
      throw new ConflictException(STALE_PRODUCT_MESSAGE);
    }

    const costCents = moneyToCents(product.costPrice);

    if (costCents === null || costCents <= 0) {
      throw new BadRequestException(
        'El costo del producto debe ser mayor a cero para calcular un precio',
      );
    }
  }

  private assertBulkSelection(dto: BulkPreviewDto): void {
    if (dto.scope === 'ALL_ACTIVE') {
      if (dto.categoryId !== undefined || dto.productIds !== undefined) {
        throw new BadRequestException(
          'La selección de todos los productos no admite categoría ni productos específicos',
        );
      }
      return;
    }

    if (dto.scope === 'CATEGORY') {
      if (!dto.categoryId || dto.productIds !== undefined) {
        throw new BadRequestException(
          'La selección por categoría requiere una categoría y no admite productos específicos',
        );
      }
      return;
    }

    if (!dto.productIds || dto.productIds.length === 0 || dto.categoryId) {
      throw new BadRequestException(
        'La selección de productos específicos requiere UUID públicos y no admite categoría',
      );
    }
  }

  private assertBulkPercentage(dto: BulkPreviewDto): void {
    if (dto.operation === 'DECREASE' && dto.percentage >= 100) {
      throw new BadRequestException(
        'La reducción debe ser estrictamente menor a 100%',
      );
    }
  }

  private computeRecommendedPrice(
    costPrice: string | number,
    desiredMargin: number,
  ): PriceCalculationResult {
    try {
      return calculateRecommendedPrice(costPrice, desiredMargin);
    } catch {
      throw new BadRequestException(
        'No se pudo calcular el precio con los valores ingresados',
      );
    }
  }

  private computeBulkSalePrice(
    salePrice: string | number,
    operation: BulkPreviewDto['operation'],
    percentage: number,
  ): number {
    try {
      return applyPercentageChange(salePrice, operation, percentage);
    } catch {
      throw new BadRequestException(
        'El porcentaje genera un precio de venta inválido',
      );
    }
  }

  private async lockOwnedProduct(
    manager: EntityManager,
    userId: number,
    publicId: string,
  ): Promise<Product> {
    const product = await manager
      .createQueryBuilder(Product, 'product')
      .setLock('pessimistic_write')
      .where('product.publicId = :publicId', { publicId })
      .andWhere('product.userId = :userId', { userId })
      .getOne();

    if (!product) {
      throw new NotFoundException(PRODUCT_NOT_FOUND_MESSAGE);
    }

    return product;
  }

  private async requireOwnedProduct(
    userId: number,
    publicId: string,
  ): Promise<Product> {
    const product = await this.productsRepository.findOne({
      where: { publicId, userId },
    });

    if (!product) {
      throw new NotFoundException(PRODUCT_NOT_FOUND_MESSAGE);
    }

    return product;
  }

  private async requireOwnedCategory(
    userId: number,
    categoryPublicId: string,
  ): Promise<Category> {
    const category = await this.categoriesRepository.findOne({
      where: { publicId: categoryPublicId, userId },
    });

    if (!category) {
      throw new NotFoundException(CATEGORY_NOT_FOUND_MESSAGE);
    }

    return category;
  }

  private async requireUserId(currentUser: PublicUser): Promise<number> {
    const user = await this.usersService.findByPublicId(currentUser.publicId);

    if (!user) {
      throw new NotFoundException(PRODUCT_NOT_FOUND_MESSAGE);
    }

    return user.id;
  }

  private async ensureConnection(): Promise<void> {
    if (!this.dataSource.isInitialized) {
      await this.dataSource.initialize();
    }
  }

  private previewSecret(): string {
    return this.configService.getOrThrow<string>('JWT_SECRET');
  }
}

function uniqueIds(ids: string[]): string[] {
  return [...new Set(ids)];
}

function normalizeReason(reason: string | null | undefined): string | null {
  if (reason === undefined || reason === null) {
    return null;
  }

  const trimmed = reason.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toStoredMoney(value: string | number): string {
  const cents = moneyToCents(value);

  if (cents === null) {
    throw new BadRequestException('El valor monetario es inválido');
  }

  return formatMoneyAmount(cents);
}

function moneyEquals(left: string | number, right: string | number): boolean {
  const leftCents = moneyToCents(left);
  const rightCents = moneyToCents(right);
  return leftCents !== null && leftCents === rightCents;
}

function requireCents(value: string | number): number {
  const cents = moneyToCents(value);

  if (cents === null) {
    throw new BadRequestException('El valor monetario es inválido');
  }

  return cents;
}

function roundPercent(hundredthsOfPercent: number): number {
  const rounded =
    hundredthsOfPercent >= 0
      ? Math.round(hundredthsOfPercent)
      : -Math.round(Math.abs(hundredthsOfPercent));
  return rounded / 100;
}
