import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { CsrfGuard } from './csrf.guard.js';

function createContext(method: string, header?: string): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        method,
        header: (name: string) =>
          name.toLowerCase() === 'x-rentio-csrf' ? header : undefined,
      }),
    }),
  } as ExecutionContext;
}

describe('CsrfGuard', () => {
  const guard = new CsrfGuard();

  it('allows safe methods without the CSRF header', () => {
    expect(guard.canActivate(createContext('GET'))).toBe(true);
  });

  it('rejects mutating requests without the CSRF header', () => {
    expect(() => guard.canActivate(createContext('POST'))).toThrow(
      ForbiddenException,
    );
  });

  it('allows mutating requests with the CSRF header', () => {
    expect(guard.canActivate(createContext('POST', '1'))).toBe(true);
  });
});
