import { HttpException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthRateLimitGuard } from './auth-rate-limit.guard.js';

function createContext(): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        ip: '127.0.0.1',
        path: '/api/v1/auth/login',
      }),
    }),
  } as ExecutionContext;
}

describe('AuthRateLimitGuard', () => {
  it('blocks requests after the configured limit', () => {
    const configService = {
      get: (key: string) => (key === 'AUTH_RATE_LIMIT' ? 2 : 60_000),
    } as ConfigService;
    const guard = new AuthRateLimitGuard(configService);
    const context = createContext();

    expect(guard.canActivate(context)).toBe(true);
    expect(guard.canActivate(context)).toBe(true);
    expect(() => guard.canActivate(context)).toThrow(HttpException);
  });
});
