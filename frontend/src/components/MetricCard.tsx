import type { ReactNode } from 'react';
import { Card } from './Card.tsx';
import styles from './MetricCard.module.css';

type MetricCardProps = {
  label: string;
  value: string;
  hint?: string;
  icon: ReactNode;
  featured?: boolean;
};

export function MetricCard({
  label,
  value,
  hint,
  icon,
  featured = false,
}: MetricCardProps) {
  return (
    <Card
      variant={featured ? 'accent' : 'default'}
      className={featured ? styles.featured : undefined}
    >
      <div className={styles.card}>
        <div className={styles.top}>
          <p className={styles.label}>{label}</p>
          <span className={styles.icon} aria-hidden="true">
            {icon}
          </span>
        </div>
        <p className={styles.value}>{value}</p>
        {hint ? <p className={styles.hint}>{hint}</p> : null}
      </div>
    </Card>
  );
}
