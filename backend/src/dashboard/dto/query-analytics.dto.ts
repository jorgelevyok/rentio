import { Type } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';
import {
  DASHBOARD_PERIODS,
  DEFAULT_DASHBOARD_PERIOD,
  type DashboardPeriod,
} from '../dashboard.constants.js';

export class QueryAnalyticsDto {
  @IsOptional()
  @Type(() => Number)
  @IsIn(DASHBOARD_PERIODS, {
    message: 'El período solo admite 7, 30 o 90 días',
  })
  period: DashboardPeriod = DEFAULT_DASHBOARD_PERIOD;
}
