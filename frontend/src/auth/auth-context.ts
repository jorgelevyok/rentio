import { createContext } from 'react';
import type { AuthUser, LoginInput, RegisterInput } from '../api/auth.ts';

export type AuthStatus =
  'loading' | 'authenticated' | 'unauthenticated' | 'offline';

export interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
