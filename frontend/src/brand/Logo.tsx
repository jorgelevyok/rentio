import { cx } from '../lib/cx.ts';
import styles from './Logo.module.css';

type LogoProps = {
  tone?: 'dark' | 'light';
};

export function Logo({ tone = 'dark' }: LogoProps) {
  return (
    <span
      className={cx(styles.logo, tone === 'light' ? styles.light : styles.dark)}
    >
      <svg
        className={styles.mark}
        viewBox="0 0 32 32"
        aria-hidden="true"
        focusable="false"
      >
        <rect className={styles.markBg} width="32" height="32" rx="8" />
        <rect
          className={styles.bar}
          x="7"
          y="18"
          width="4.5"
          height="7"
          rx="1.2"
        />
        <rect
          className={styles.bar}
          x="13.75"
          y="13"
          width="4.5"
          height="12"
          rx="1.2"
        />
        <rect
          className={styles.bar}
          x="20.5"
          y="8"
          width="4.5"
          height="17"
          rx="1.2"
        />
      </svg>
      <span className={styles.word}>Rentio</span>
    </span>
  );
}
