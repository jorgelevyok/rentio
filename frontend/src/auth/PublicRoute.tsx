import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { useAuth } from './useAuth.ts';

export function PublicRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth();

  if (status === 'loading') {
    return <p className="session-status">Verificando sesión…</p>;
  }

  if (status === 'authenticated') {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
