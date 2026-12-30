import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { PublicUser } from '../users/user.public.js';
import { QueryPriceHistoryDto } from './dto/query-price-history.dto.js';
import type {
  PaginatedPriceHistory,
  PublicPriceHistoryDetail,
} from './price-history.public.js';
import { PriceHistoryService } from './price-history.service.js';

@Controller('price-history')
@UseGuards(JwtAuthGuard)
export class PriceHistoryController {
  constructor(private readonly priceHistoryService: PriceHistoryService) {}

  @Get()
  list(
    @CurrentUser() user: PublicUser,
    @Query() query: QueryPriceHistoryDto,
  ): Promise<PaginatedPriceHistory> {
    return this.priceHistoryService.list(user, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: PublicUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<PublicPriceHistoryDetail> {
    return this.priceHistoryService.findOne(user, id);
  }
}
