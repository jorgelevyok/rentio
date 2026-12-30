import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { PublicUser } from '../users/user.public.js';
import { DashboardService } from './dashboard.service.js';
import type {
  DashboardAnalytics,
  DashboardSummary,
} from './dashboard.public.js';
import { QueryAnalyticsDto } from './dto/query-analytics.dto.js';

@Controller('dashboard')
@UseGuards(JwtAuthGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  getSummary(@CurrentUser() user: PublicUser): Promise<DashboardSummary> {
    return this.dashboardService.getSummary(user);
  }

  @Get('analytics')
  getAnalytics(
    @CurrentUser() user: PublicUser,
    @Query() query: QueryAnalyticsDto,
  ): Promise<DashboardAnalytics> {
    return this.dashboardService.getAnalytics(user, query);
  }
}
