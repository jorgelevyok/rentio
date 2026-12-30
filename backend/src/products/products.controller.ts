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
import { CreateProductDto } from './dto/create-product.dto.js';
import { QueryProductsDto } from './dto/query-products.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import type { PaginatedProducts, PublicProduct } from './product.public.js';
import { ProductsService } from './products.service.js';

@Controller('products')
@UseGuards(JwtAuthGuard)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  list(
    @CurrentUser() user: PublicUser,
    @Query() query: QueryProductsDto,
  ): Promise<PaginatedProducts> {
    return this.productsService.list(user, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: PublicUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<PublicProduct> {
    return this.productsService.findOne(user, id);
  }

  @Post()
  create(
    @CurrentUser() user: PublicUser,
    @Body() body: CreateProductDto,
  ): Promise<PublicProduct> {
    return this.productsService.create(user, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: PublicUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: UpdateProductDto,
  ): Promise<PublicProduct> {
    return this.productsService.update(user, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: PublicUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<void> {
    return this.productsService.remove(user, id);
  }
}
