import { LayoutDashboard } from 'lucide-react';
import { useAuth } from '../auth/useAuth.ts';
import { Badge } from '../components/Badge.tsx';
import { Card } from '../components/Card.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import styles from './dashboard.module.css';

export function DashboardPage() {
  const { user } = useAuth();

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <p className={styles.kicker}>Inicio</p>
        <h1 className={styles.title}>Hola, {user?.name}</h1>
        <p className={styles.lead}>
          Rentio reúne la rentabilidad de tu catálogo. Esta es la base visual
          del producto; los módulos comerciales se habilitarán en las próximas
          etapas.
        </p>
      </header>
      <Card variant="accent">
        <Badge variant="info">En preparación</Badge>
        <EmptyState
          icon={<LayoutDashboard size={22} aria-hidden="true" />}
          title="Los módulos comerciales todavía no están disponibles"
          description="Productos, categorías, calculadora, actualización de precios e historial se incorporarán más adelante. Por ahora podés recorrer el inicio y cerrar sesión desde el menú de usuario."
        />
      </Card>
    </div>
  );
}
