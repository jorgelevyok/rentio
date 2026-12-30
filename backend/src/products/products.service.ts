import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { Category } from '../categories/category.entity.js';
import { UsersService } from '../users/users.service.js';
import type { PublicUser } from '../users/user.public.js';
import type { CreateProductDto } from './dto/create-product.dto.js';
import type { QueryProductsDto } from './dto/query-products.dto.js';
import type { UpdateProductDto } from './dto/update-product.dto.js';
import { formatMoneyAmount, moneyToCents } from './product-money.js';
import { Product } from './product.entity.js';
import {
  normalizeProductDescription,
  normalizeProductName,
  normalizeProductSku,
  toPublicProduct,
  type PaginatedProducts,
  type PublicProduct,
} from './product.public.js';

const DUPLICATE_SKU_MESSAGE = 'Ya existe un producto con ese SKU';
const PRODUCT_NOT_FOUND_MESSAGE = 'Producto no encontrado';
const CATEGORY_NOT_FOUND_MESSAGE = 'Categoría no encontrada';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly usersService: UsersService,
  ) {}

  async list(
    currentUser: PublicUser,
    query: QueryProductsDto,
  ): Promise<PaginatedProducts> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const builder = this.productsRepository
      .createQueryBuilder('product')
      .innerJoinAndSelect('product.category', 'category')
      .where('product.userId = :userId', { userId });

    if (query.search) {
      builder.andWhere(
        "(product.name ILIKE :search ESCAPE '\\' OR product.sku ILIKE :search ESCAPE '\\')",
        { search: `%${escapeLike(query.search)}%` },
      );
    }

    if (query.categoryId) {
      builder.andWhere('category.publicId = :categoryPublicId', {
        categoryPublicId: query.categoryId,
      });
    }

    if (query.isActive !== undefined) {
      builder.andWhere('product.isActive = :isActive', {
        isActive: query.isActive,
      });
    }

    builder
      .orderBy(
        sortColumn(query.sortBy),
        query.sortOrder === 'desc' ? 'DESC' : 'ASC',
      )
      .addOrderBy('product.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [rows, total] = await builder.getManyAndCount();

    return {
      data: rows.map(toPublicProduct),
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
  ): Promise<PublicProduct> {
    const product = await this.findOwnedProduct(currentUser, publicId);
    return toPublicProduct(product);
  }

  async create(
    currentUser: PublicUser,
    dto: CreateProductDto,
  ): Promise<PublicProduct> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();
    const category = await this.requireOwnedCategory(userId, dto.categoryId);

    const product = this.productsRepository.create({
      userId,
      categoryId: category.id,
      name: normalizeProductName(dto.name),
      description: normalizeProductDescription(dto.description),
      sku: normalizeProductSku(dto.sku),
      costPrice: toStoredMoney(dto.costPrice),
      salePrice: toStoredMoney(dto.salePrice),
      isActive: dto.isActive ?? true,
    });

    try {
      const saved = await this.productsRepository.save(product);
      return this.findOwnedProductById(userId, saved.id);
    } catch (error) {
      this.rethrowSkuConflict(error);
    }
  }

  async update(
    currentUser: PublicUser,
    publicId: string,
    dto: UpdateProductDto,
  ): Promise<PublicProduct> {
    const product = await this.findOwnedProduct(currentUser, publicId);
    const nextCategoryId =
      dto.categoryId !== undefined
        ? (await this.requireOwnedCategory(product.userId, dto.categoryId)).id
        : product.categoryId;

    try {
      const result = await this.productsRepository.update(
        { id: product.id, userId: product.userId },
        {
          name:
            dto.name !== undefined
              ? normalizeProductName(dto.name)
              : product.name,
          description:
            dto.description !== undefined
              ? normalizeProductDescription(dto.description)
              : product.description,
          sku:
            dto.sku !== undefined ? normalizeProductSku(dto.sku) : product.sku,
          categoryId: nextCategoryId,
          costPrice:
            dto.costPrice !== undefined
              ? toStoredMoney(dto.costPrice)
              : product.costPrice,
          salePrice:
            dto.salePrice !== undefined
              ? toStoredMoney(dto.salePrice)
              : product.salePrice,
          isActive:
            dto.isActive !== undefined ? dto.isActive : product.isActive,
        },
      );

      if (!result.affected) {
        throw new NotFoundException(PRODUCT_NOT_FOUND_MESSAGE);
      }
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }

      this.rethrowSkuConflict(error);
    }

    return this.findOwnedProductById(product.userId, product.id);
  }

  async remove(currentUser: PublicUser, publicId: string): Promise<void> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();

    const result = await this.productsRepository.softDelete({
      publicId,
      userId,
    });

    if (!result.affected) {
      throw new NotFoundException(PRODUCT_NOT_FOUND_MESSAGE);
    }
  }

  private async findOwnedProduct(
    currentUser: PublicUser,
    publicId: string,
  ): Promise<Product> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();

    const product = await this.productsRepository.findOne({
      where: { publicId, userId },
      relations: { category: true },
    });

    if (!product) {
      throw new NotFoundException(PRODUCT_NOT_FOUND_MESSAGE);
    }

    return product;
  }

  private async findOwnedProductById(
    userId: number,
    id: number,
  ): Promise<PublicProduct> {
    const product = await this.productsRepository.findOne({
      where: { id, userId },
      relations: { category: true },
    });

    if (!product) {
      throw new NotFoundException(PRODUCT_NOT_FOUND_MESSAGE);
    }

    return toPublicProduct(product);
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

  private rethrowSkuConflict(error: unknown): never {
    if (this.isUniqueViolation(error)) {
      throw new ConflictException(DUPLICATE_SKU_MESSAGE);
    }

    throw error;
  }

  private isUniqueViolation(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }

    const driverError: unknown = error.driverError;

    return (
      typeof driverError === 'object' &&
      driverError !== null &&
      'code' in driverError &&
      driverError.code === '23505'
    );
  }
}

function sortColumn(sortBy: QueryProductsDto['sortBy'] | undefined): string {
  switch (sortBy) {
    case 'costPrice':
      return 'product.costPrice';
    case 'salePrice':
      return 'product.salePrice';
    case 'createdAt':
      return 'product.createdAt';
    default:
      return 'product.name';
  }
}

function toStoredMoney(value: number): string {
  const cents = moneyToCents(value);

  if (cents === null) {
    throw new BadRequestException('El valor monetario es inválido');
  }

  return formatMoneyAmount(cents);
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}
