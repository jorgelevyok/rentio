import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createTypeOrmOptions } from '../config/database.config.js';
import { User } from '../users/user.entity.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...createTypeOrmOptions(),
        entities: [User],
        autoLoadEntities: true,
        manualInitialization: true,
        retryAttempts: 1,
      }),
    }),
  ],
})
export class DatabaseModule {}
