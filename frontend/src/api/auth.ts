import { apiRequest } from './client.ts';

export interface AuthUser {
  publicId: string;
  name: string;
  email: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export function register(input: RegisterInput): Promise<AuthUser | undefined> {
  return apiRequest<AuthUser>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function login(input: LoginInput): Promise<AuthUser | undefined> {
  return apiRequest<AuthUser>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function logout(): Promise<undefined> {
  return apiRequest<undefined>('/auth/logout', { method: 'POST' });
}

export function getCurrentUser(
  signal?: AbortSignal,
): Promise<AuthUser | undefined> {
  return apiRequest<AuthUser>('/auth/me', { signal });
}
