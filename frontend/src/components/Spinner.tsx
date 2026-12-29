import styles from './Spinner.module.css';

type SpinnerProps = {
  label?: string;
};

export function Spinner({ label }: SpinnerProps) {
  if (!label) {
    return <span className={styles.spinner} aria-hidden="true" />;
  }

  return (
    <span className={styles.wrap} role="status">
      <span className={styles.spinner} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
