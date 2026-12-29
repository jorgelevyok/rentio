import type { ReactNode } from 'react';
import { cx } from '../lib/cx.ts';
import styles from './Badge.module.css';

export type BadgeVariant =
  'success' | 'warning' | 'danger' | 'neutral' | 'info';

type BadgeProps = {
  children: ReactNode;
  variant?: BadgeVariant;
};

export function Badge({ children, variant = 'neutral' }: BadgeProps) {
  return <span className={cx(styles.badge, styles[variant])}>{children}</span>;
}
