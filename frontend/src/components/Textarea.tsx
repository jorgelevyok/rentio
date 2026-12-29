import type { ComponentProps } from 'react';
import { cx } from '../lib/cx.ts';
import styles from './Textarea.module.css';

export type TextareaProps = Omit<ComponentProps<'textarea'>, 'id'> & {
  id: string;
  label: string;
  error?: string;
};

export function Textarea({
  id,
  label,
  error,
  className,
  disabled,
  ...props
}: TextareaProps) {
  const errorId = `${id}-error`;

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
        className={cx(
          styles.textarea,
          error ? styles.invalid : undefined,
          className,
        )}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...props}
      />
      {error ? (
        <p className={styles.error} id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
