import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { UsersModule } from '../users/users.module.js';
import { PriceHistoryController } from './price-history.controller.js';
import { PriceHistory } from './price-history.entity.js';
import { PriceHistoryService } from './price-history.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([PriceHistory]),
    UsersModule,
    AuthModule,
  ],
  controllers: [PriceHistoryController],
  providers: [PriceHistoryService],
  exports: [PriceHistoryService],
})
export class PriceHistoryModule {}
