import type { ReactNode } from 'react';
import { cx } from '../lib/cx.ts';
import styles from './Card.module.css';

export type CardVariant = 'default' | 'muted' | 'accent';

type CardProps = {
  children: ReactNode;
  variant?: CardVariant;
  className?: string;
};

export function Card({ children, variant = 'default', className }: CardProps) {
  return (
    <div
      className={cx(
        styles.card,
        variant === 'default' ? undefined : styles[variant],
        className,
      )}
    >
      {children}
    </div>
  );
}
