import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { useAuth } from './useAuth.ts';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth();

  if (status === 'loading') {
    return <p className="session-status">Verificando sesión…</p>;
  }

  if (status === 'offline') {
    return (
      <main className="session-status">
        <h1>No hay conexión con el servidor</h1>
        <p>Reintentá cuando la API esté disponible.</p>
      </main>
    );
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace />;
  }

  return children;
}
