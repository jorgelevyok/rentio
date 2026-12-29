import {
  createParamDecorator,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import type { PublicUser } from '../users/user.public.js';

function isPublicUser(value: unknown): value is PublicUser {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  return (
    'publicId' in value &&
    typeof value.publicId === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'email' in value &&
    typeof value.email === 'string'
  );
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): PublicUser => {
    const request = context.switchToHttp().getRequest<Request>();

    if (!isPublicUser(request.user)) {
      throw new UnauthorizedException('Sesión inválida');
    }

    return request.user;
  },
);
