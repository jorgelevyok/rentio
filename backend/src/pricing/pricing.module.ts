import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { Category } from '../categories/category.entity.js';
import { PriceHistoryModule } from '../price-history/price-history.module.js';
import { Product } from '../products/product.entity.js';
import { UsersModule } from '../users/users.module.js';
import { PricingController } from './pricing.controller.js';
import { PricingService } from './pricing.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Product, Category]),
    UsersModule,
    AuthModule,
    PriceHistoryModule,
  ],
  controllers: [PricingController],
  providers: [PricingService],
})
export class PricingModule {}
