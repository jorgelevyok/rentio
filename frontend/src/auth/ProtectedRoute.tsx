import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { ErrorState } from '../components/ErrorState.tsx';
import { Spinner } from '../components/Spinner.tsx';
import { useAuth } from './useAuth.ts';
import styles from './session.module.css';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth();

  if (status === 'loading') {
    return (
      <div className={styles.screen}>
        <div className={styles.status}>
          <Spinner label="Verificando sesión" />
          <p>Verificando sesión…</p>
        </div>
      </div>
    );
  }

  if (status === 'offline') {
    return (
      <main className={styles.screen}>
        <ErrorState
          message="No hay conexión con el servidor. Reintentá cuando la API esté disponible."
          onRetry={() => {
            window.location.reload();
          }}
        />
      </main>
    );
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace />;
  }

  return children;
}
