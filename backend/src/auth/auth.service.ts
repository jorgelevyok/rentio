import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import type { Response } from 'express';
import { UsersService } from '../users/users.service.js';
import { toPublicUser, type PublicUser } from '../users/user.public.js';
import { AUTH_COOKIE_NAME, getAuthCookieOptions } from './auth-cookie.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';

const DUMMY_PASSWORD_HASH =
  '$2b$10$oqrt6HE9EIsn9tRNfEqjFu9kJTPWJdvZvbaj9evuniMp5wC62pi9u';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto, response: Response): Promise<PublicUser> {
    const existing = await this.usersService.findByEmail(dto.email);

    if (existing) {
      throw new ConflictException('El correo ya está registrado');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.usersService.create({
      name: dto.name,
      email: dto.email,
      passwordHash,
    });
    this.setAuthCookie(response, user.publicId);
    return toPublicUser(user);
  }

  async login(dto: LoginDto, response: Response): Promise<PublicUser> {
    const user = await this.usersService.findByEmail(dto.email);
    const passwordMatches = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );

    if (!user || !passwordMatches) {
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('La cuenta no está activa');
    }

    this.setAuthCookie(response, user.publicId);
    return toPublicUser(user);
  }

  logout(response: Response): void {
    const options = this.cookieOptions();
    response.clearCookie(AUTH_COOKIE_NAME, {
      httpOnly: options.httpOnly,
      sameSite: options.sameSite,
      secure: options.secure,
      path: options.path,
    });
  }

  private setAuthCookie(response: Response, publicId: string): void {
    const token = this.jwtService.sign({ sub: publicId });
    response.cookie(AUTH_COOKIE_NAME, token, this.cookieOptions());
  }

  private cookieOptions() {
    return getAuthCookieOptions(
      this.configService.getOrThrow<string>('NODE_ENV'),
      this.configService.getOrThrow<string>('JWT_EXPIRES_IN'),
    );
  }
}
