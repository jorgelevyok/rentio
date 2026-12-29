import type { CookieOptions } from 'express';

export const AUTH_COOKIE_NAME = 'rentio_access_token';
export const CSRF_HEADER_NAME = 'x-rentio-csrf';

export function getAuthCookieOptions(
  nodeEnv: string,
  expiresIn: string,
): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: nodeEnv === 'production',
    path: '/',
    maxAge: parseExpiresInMs(expiresIn),
  };
}

export function parseExpiresInMs(expiresIn: string): number {
  const match = /^(\d+)(ms|s|m|h|d)$/.exec(expiresIn.trim());

  if (!match) {
    throw new Error('Invalid JWT_EXPIRES_IN format');
  }

  const amount = Number(match[1]);
  const unit = match[2];

  switch (unit) {
    case 'ms':
      return amount;
    case 's':
      return amount * 1000;
    case 'm':
      return amount * 60 * 1000;
    case 'h':
      return amount * 60 * 60 * 1000;
    case 'd':
      return amount * 24 * 60 * 60 * 1000;
    default:
      throw new Error('Invalid JWT_EXPIRES_IN format');
  }
}
