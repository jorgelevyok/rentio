import { getAuthCookieOptions, parseExpiresInMs } from './auth-cookie.js';

describe('auth cookie helpers', () => {
  it('parses JWT expiration units', () => {
    expect(parseExpiresInMs('24h')).toBe(24 * 60 * 60 * 1000);
    expect(parseExpiresInMs('15m')).toBe(15 * 60 * 1000);
  });

  it('sets HttpOnly, SameSite=Lax and Secure only in production', () => {
    expect(getAuthCookieOptions('development', '24h')).toEqual(
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        secure: false,
        path: '/',
      }),
    );
    expect(getAuthCookieOptions('production', '24h').secure).toBe(true);
  });
});
