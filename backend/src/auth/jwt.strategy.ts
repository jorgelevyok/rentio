import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../users/users.service.js';
import { toPublicUser, type PublicUser } from '../users/user.public.js';
import { AUTH_COOKIE_NAME } from './auth-cookie.js';

interface JwtPayload {
  sub: string;
}

function extractJwtFromCookie(request: Request): string | null {
  const cookies: unknown = request.cookies;

  if (typeof cookies !== 'object' || cookies === null) {
    return null;
  }

  const token = (cookies as Record<string, unknown>)[AUTH_COOKIE_NAME];
  return typeof token === 'string' && token.length > 0 ? token : null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([extractJwtFromCookie]),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<PublicUser> {
    if (!payload.sub) {
      throw new UnauthorizedException('Sesión inválida');
    }

    const user = await this.usersService.findByPublicId(payload.sub);

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Sesión inválida');
    }

    return toPublicUser(user);
  }
}
