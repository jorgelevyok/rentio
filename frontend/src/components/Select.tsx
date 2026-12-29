import type { ComponentProps } from 'react';
import { ChevronDown } from 'lucide-react';
import { cx } from '../lib/cx.ts';
import styles from './Select.module.css';

export type SelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

export type SelectProps = Omit<ComponentProps<'select'>, 'id'> & {
  id: string;
  label: string;
  options: readonly SelectOption[];
  error?: string;
  placeholder?: string;
};

export function Select({
  id,
  label,
  options,
  error,
  placeholder,
  className,
  disabled,
  ...props
}: SelectProps) {
  const errorId = `${id}-error`;

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <div className={styles.control}>
        <select
          id={id}
          className={cx(
            styles.select,
            error ? styles.invalid : undefined,
            className,
          )}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          {...props}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              disabled={option.disabled}
            >
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className={styles.icon} aria-hidden="true" />
      </div>
      {error ? (
        <p className={styles.error} id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
