import { ServiceUnavailableException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { HealthService } from './health.service.js';

describe('HealthService', () => {
  let healthService: HealthService;
  const dataSource = {
    isInitialized: true,
    initialize: vi.fn(),
    query: vi.fn(),
  };

  beforeEach(async () => {
    dataSource.isInitialized = true;
    dataSource.initialize.mockReset();
    dataSource.query.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HealthService,
        {
          provide: getDataSourceToken(),
          useValue: dataSource,
        },
      ],
    }).compile();

    healthService = module.get(HealthService);
  });

  it('returns ok when PostgreSQL responds', async () => {
    dataSource.query.mockResolvedValue([{ '?column?': 1 }]);

    await expect(healthService.check()).resolves.toEqual({
      status: 'ok',
      database: 'up',
    });
  });

  it('returns 503 when PostgreSQL is unavailable', async () => {
    dataSource.query.mockRejectedValue(new Error('connection refused'));

    await expect(healthService.check()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
