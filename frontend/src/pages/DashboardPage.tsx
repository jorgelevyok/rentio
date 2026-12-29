import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../auth/useAuth.ts';
import styles from './dashboard.module.css';

export function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleLogout() {
    setIsSubmitting(true);

    try {
      await logout();
      await navigate('/login');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <h1 className={styles.title}>Hola, {user?.name}</h1>
        <p className={styles.text}>Bienvenido a Rentio.</p>
        <button
          className={styles.button}
          type="button"
          onClick={() => {
            void handleLogout();
          }}
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </button>
      </section>
    </main>
  );
}
