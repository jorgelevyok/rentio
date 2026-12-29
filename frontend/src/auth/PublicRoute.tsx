import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { Spinner } from '../components/Spinner.tsx';
import { useAuth } from './useAuth.ts';
import styles from './session.module.css';

export function PublicRoute({ children }: { children: ReactNode }) {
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

  if (status === 'authenticated') {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
