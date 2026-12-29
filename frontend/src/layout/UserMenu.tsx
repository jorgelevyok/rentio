import { useEffect, useRef, useState } from 'react';
import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useAuth } from '../auth/useAuth.ts';
import { Button } from '../components/Button.tsx';
import { useToast } from '../components/useToast.ts';
import { getInitials } from '../lib/initials.ts';
import styles from './UserMenu.module.css';

export function UserMenu() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);

    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  if (!user) {
    return null;
  }

  async function handleLogout() {
    setLoggingOut(true);

    try {
      await logout();
      await navigate('/login');
    } catch {
      notify({
        tone: 'error',
        message: 'No se pudo cerrar la sesión.',
      });
    } finally {
      setLoggingOut(false);
      setOpen(false);
    }
  }

  return (
    <div className={styles.menu} ref={rootRef}>
      <button
        ref={triggerRef}
        className={styles.trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="user-menu"
        onClick={() => setOpen((current) => !current)}
      >
        <span className={styles.avatar} aria-hidden="true">
          {getInitials(user.name)}
        </span>
        <span className={styles.name} aria-hidden="true">
          {user.name}
        </span>
        <span className="sr-only">Menú de {user.name}</span>
      </button>
      {open ? (
        <div className={styles.dropdown} id="user-menu" role="menu">
          <div className={styles.identity}>
            <p className={styles.fullName}>{user.name}</p>
            <p className={styles.email}>{user.email}</p>
          </div>
          <Button
            variant="outline"
            icon={<LogOut size={16} aria-hidden="true" />}
            loading={loggingOut}
            onClick={() => {
              void handleLogout();
            }}
            role="menuitem"
          >
            {loggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
