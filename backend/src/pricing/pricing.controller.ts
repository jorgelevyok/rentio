import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { PublicUser } from '../users/user.public.js';
import { ApplyPriceDto } from './dto/apply-price.dto.js';
import { BulkApplyDto } from './dto/bulk-apply.dto.js';
import { BulkPreviewDto } from './dto/bulk-preview.dto.js';
import { CalculatePriceDto } from './dto/calculate-price.dto.js';
import type {
  ApplyPriceResult,
  BulkApplyResult,
  BulkPreviewResult,
  PriceCalculationResult,
} from './pricing.public.js';
import { PricingService } from './pricing.service.js';

@Controller('pricing')
@UseGuards(JwtAuthGuard)
export class PricingController {
  constructor(private readonly pricingService: PricingService) {}

  @Post('calculate')
  calculate(
    @CurrentUser() user: PublicUser,
    @Body() body: CalculatePriceDto,
  ): Promise<PriceCalculationResult> {
    return this.pricingService.calculate(user, body);
  }

  @Post('apply')
  apply(
    @CurrentUser() user: PublicUser,
    @Body() body: ApplyPriceDto,
  ): Promise<ApplyPriceResult> {
    return this.pricingService.apply(user, body);
  }

  @Post('bulk/preview')
  previewBulk(
    @CurrentUser() user: PublicUser,
    @Body() body: BulkPreviewDto,
  ): Promise<BulkPreviewResult> {
    return this.pricingService.previewBulk(user, body);
  }

  @Post('bulk/apply')
  applyBulk(
    @CurrentUser() user: PublicUser,
    @Body() body: BulkApplyDto,
  ): Promise<BulkApplyResult> {
    return this.pricingService.applyBulk(user, body);
  }
}
