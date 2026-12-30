import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createTypeOrmOptions } from '../config/database.config.js';
import { Category } from '../categories/category.entity.js';
import { PriceHistory } from '../price-history/price-history.entity.js';
import { Product } from '../products/product.entity.js';
import { User } from '../users/user.entity.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...createTypeOrmOptions(),
        entities: [User, Category, Product, PriceHistory],
        autoLoadEntities: true,
        manualInitialization: true,
        retryAttempts: 1,
      }),
    }),
  ],
})
export class DatabaseModule {}
