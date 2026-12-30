import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PriceHistory } from './price-history.entity.js';
import { PriceHistoryService } from './price-history.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([PriceHistory])],
  providers: [PriceHistoryService],
  exports: [PriceHistoryService],
})
export class PriceHistoryModule {}
