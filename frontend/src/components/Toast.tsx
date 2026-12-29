import { X } from 'lucide-react';
import { cx } from '../lib/cx.ts';
import type { ToastTone } from './toast-context.ts';
import styles from './Toast.module.css';

type ToastProps = {
  tone: ToastTone;
  message: string;
  onClose: () => void;
};

export function Toast({ tone, message, onClose }: ToastProps) {
  return (
    <div
      className={cx(styles.toast, styles[tone])}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <p className={styles.message}>{message}</p>
      <button
        className={styles.close}
        type="button"
        onClick={onClose}
        aria-label="Cerrar notificación"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
