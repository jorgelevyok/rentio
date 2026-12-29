import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { PublicUser } from '../users/user.public.js';
import { CategoriesService } from './categories.service.js';
import type {
  PaginatedCategories,
  PublicCategory,
} from './category.public.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { QueryCategoriesDto } from './dto/query-categories.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

@Controller('categories')
@UseGuards(JwtAuthGuard)
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  list(
    @CurrentUser() user: PublicUser,
    @Query() query: QueryCategoriesDto,
  ): Promise<PaginatedCategories> {
    return this.categoriesService.list(user, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: PublicUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<PublicCategory> {
    return this.categoriesService.findOne(user, id);
  }

  @Post()
  create(
    @CurrentUser() user: PublicUser,
    @Body() body: CreateCategoryDto,
  ): Promise<PublicCategory> {
    return this.categoriesService.create(user, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: PublicUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: UpdateCategoryDto,
  ): Promise<PublicCategory> {
    return this.categoriesService.update(user, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: PublicUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<void> {
    return this.categoriesService.remove(user, id);
  }
}
