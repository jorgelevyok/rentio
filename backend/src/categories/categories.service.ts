import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { UsersService } from '../users/users.service.js';
import type { PublicUser } from '../users/user.public.js';
import { Category } from './category.entity.js';
import {
  normalizeCategoryDescription,
  normalizeCategoryName,
  toPublicCategory,
  type PaginatedCategories,
  type PublicCategory,
} from './category.public.js';
import type { CreateCategoryDto } from './dto/create-category.dto.js';
import type { QueryCategoriesDto } from './dto/query-categories.dto.js';
import type { UpdateCategoryDto } from './dto/update-category.dto.js';

const DUPLICATE_NAME_MESSAGE = 'Ya existe una categoría con ese nombre';
const NOT_FOUND_MESSAGE = 'Categoría no encontrada';
const CATEGORY_HAS_PRODUCTS_MESSAGE =
  'No se puede eliminar la categoría porque tiene productos asociados';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly usersService: UsersService,
  ) {}

  async list(
    currentUser: PublicUser,
    query: QueryCategoriesDto,
  ): Promise<PaginatedCategories> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const builder = this.categoriesRepository
      .createQueryBuilder('category')
      .where('category.userId = :userId', { userId });

    if (query.search) {
      builder.andWhere("category.name ILIKE :search ESCAPE '\\'", {
        search: `%${escapeLike(query.search)}%`,
      });
    }

    const sortColumn =
      query.sortBy === 'createdAt' ? 'category.createdAt' : 'category.name';

    builder
      .orderBy(sortColumn, query.sortOrder === 'desc' ? 'DESC' : 'ASC')
      .addOrderBy('category.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [rows, total] = await builder.getManyAndCount();

    return {
      data: rows.map(toPublicCategory),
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
  ): Promise<PublicCategory> {
    const category = await this.findOwnedCategory(currentUser, publicId);
    return toPublicCategory(category);
  }

  async create(
    currentUser: PublicUser,
    dto: CreateCategoryDto,
  ): Promise<PublicCategory> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();

    const category = this.categoriesRepository.create({
      userId,
      name: normalizeCategoryName(dto.name),
      description: normalizeCategoryDescription(dto.description),
    });

    try {
      const saved = await this.categoriesRepository.save(category);
      return toPublicCategory(saved);
    } catch (error) {
      this.rethrowDuplicate(error);
    }
  }

  async update(
    currentUser: PublicUser,
    publicId: string,
    dto: UpdateCategoryDto,
  ): Promise<PublicCategory> {
    const category = await this.findOwnedCategory(currentUser, publicId);
    const nextName =
      dto.name !== undefined ? normalizeCategoryName(dto.name) : category.name;
    const nextDescription =
      dto.description !== undefined
        ? normalizeCategoryDescription(dto.description)
        : category.description;

    try {
      const result = await this.categoriesRepository.update(
        { id: category.id, userId: category.userId },
        {
          name: nextName,
          description: nextDescription,
        },
      );

      if (!result.affected) {
        throw new NotFoundException(NOT_FOUND_MESSAGE);
      }
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }

      this.rethrowDuplicate(error);
    }

    const updated = await this.categoriesRepository.findOne({
      where: { id: category.id, userId: category.userId },
    });

    if (!updated) {
      throw new NotFoundException(NOT_FOUND_MESSAGE);
    }

    return toPublicCategory(updated);
  }

  async remove(currentUser: PublicUser, publicId: string): Promise<void> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();

    try {
      const result = await this.categoriesRepository.delete({
        publicId,
        userId,
      });

      if (!result.affected) {
        throw new NotFoundException(NOT_FOUND_MESSAGE);
      }
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }

      if (this.isForeignKeyViolation(error)) {
        throw new ConflictException(CATEGORY_HAS_PRODUCTS_MESSAGE);
      }

      throw error;
    }
  }

  private async findOwnedCategory(
    currentUser: PublicUser,
    publicId: string,
  ): Promise<Category> {
    const userId = await this.requireUserId(currentUser);
    await this.ensureConnection();

    const category = await this.categoriesRepository.findOne({
      where: { publicId, userId },
    });

    if (!category) {
      throw new NotFoundException(NOT_FOUND_MESSAGE);
    }

    return category;
  }

  private async requireUserId(currentUser: PublicUser): Promise<number> {
    const user = await this.usersService.findByPublicId(currentUser.publicId);

    if (!user) {
      throw new NotFoundException(NOT_FOUND_MESSAGE);
    }

    return user.id;
  }

  private async ensureConnection(): Promise<void> {
    if (!this.dataSource.isInitialized) {
      await this.dataSource.initialize();
    }
  }

  private rethrowDuplicate(error: unknown): never {
    if (this.isUniqueViolation(error)) {
      throw new ConflictException(DUPLICATE_NAME_MESSAGE);
    }

    throw error;
  }

  private isUniqueViolation(error: unknown): boolean {
    return this.hasDriverCode(error, '23505');
  }

  private isForeignKeyViolation(error: unknown): boolean {
    return this.hasDriverCode(error, '23503');
  }

  private hasDriverCode(error: unknown, code: string): boolean {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }

    const driverError: unknown = error.driverError;

    return (
      typeof driverError === 'object' &&
      driverError !== null &&
      'code' in driverError &&
      driverError.code === code
    );
  }
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}
