import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createTypeOrmOptions } from '../config/database.config.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...createTypeOrmOptions(),
        autoLoadEntities: true,
        manualInitialization: true,
        retryAttempts: 1,
      }),
    }),
  ],
})
export class DatabaseModule {}
