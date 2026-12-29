import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  getCurrentUser,
  login as loginRequest,
  logout as logoutRequest,
  register as registerRequest,
  type AuthUser,
  type LoginInput,
  type RegisterInput,
} from '../api/auth.ts';
import { ApiError } from '../api/types.ts';
import { AuthContext, type AuthStatus } from './auth-context.ts';

function sessionStatusFromError(error: unknown): AuthStatus {
  if (error instanceof ApiError && error.statusCode === 401) {
    return 'unauthenticated';
  }

  return 'offline';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  useEffect(() => {
    const controller = new AbortController();

    function applyUser(currentUser: AuthUser | undefined) {
      if (controller.signal.aborted) {
        return;
      }

      if (currentUser) {
        setUser(currentUser);
        setStatus('authenticated');
        return;
      }

      setUser(null);
      setStatus('unauthenticated');
    }

    function applyError(error: unknown) {
      if (controller.signal.aborted) {
        return;
      }

      setUser(null);
      setStatus(sessionStatusFromError(error));
    }

    getCurrentUser(controller.signal).then(applyUser).catch(applyError);

    function handleFocus() {
      getCurrentUser().then(applyUser).catch(applyError);
    }

    window.addEventListener('focus', handleFocus);

    return () => {
      controller.abort();
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    const currentUser = await loginRequest(input);

    if (!currentUser) {
      throw new ApiError({
        statusCode: 500,
        message: 'No se pudo iniciar sesión',
        error: 'Internal Server Error',
      });
    }

    setUser(currentUser);
    setStatus('authenticated');
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const currentUser = await registerRequest(input);

    if (!currentUser) {
      throw new ApiError({
        statusCode: 500,
        message: 'No se pudo crear la cuenta',
        error: 'Internal Server Error',
      });
    }

    setUser(currentUser);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    await logoutRequest();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const value = useMemo(
    () => ({ user, status, login, register, logout }),
    [user, status, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
