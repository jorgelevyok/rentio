import { useEffect, useState, type ReactNode } from 'react';
import { Menu, X } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { Logo } from '../brand/Logo.tsx';
import { cx } from '../lib/cx.ts';
import { UserMenu } from './UserMenu.tsx';
import styles from './AppLayout.module.css';

const NAV_ITEMS = [
  { label: 'Inicio', to: '/dashboard' },
  { label: 'Productos', to: '/products' },
  { label: 'Categorías', to: '/categories' },
  { label: 'Calculadora', to: '/calculator' },
  { label: 'Actualización de precios', to: '/pricing' },
  { label: 'Historial' },
] as const;

type AppLayoutProps = {
  children: ReactNode;
};

export function AppLayout({ children }: AppLayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }

    document.addEventListener('keydown', handleKey);

    return () => {
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  return (
    <div className={styles.shell}>
      <a className={styles.skip} href="#contenido">
        Saltar al contenido
      </a>
      <header className={styles.header}>
        <div className={styles.bar}>
          <Link
            className={styles.brand}
            to="/dashboard"
            aria-label="Rentio, ir a inicio"
            onClick={() => setMenuOpen(false)}
          >
            <Logo tone="light" />
          </Link>
          <nav
            className={cx(styles.nav, menuOpen ? styles.navOpen : undefined)}
            id="navegacion-principal"
            aria-label="Principal"
          >
            {NAV_ITEMS.map((item) =>
              'to' in item ? (
                <NavLink
                  key={item.label}
                  className={({ isActive }) =>
                    cx(styles.link, isActive ? styles.active : undefined)
                  }
                  to={item.to}
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </NavLink>
              ) : (
                <span
                  key={item.label}
                  className={styles.disabled}
                  aria-disabled="true"
                >
                  {item.label}
                  <span className={styles.soon}>Pronto</span>
                </span>
              ),
            )}
          </nav>
          <div className={styles.actions}>
            <button
              className={styles.menuButton}
              type="button"
              aria-expanded={menuOpen}
              aria-controls="navegacion-principal"
              onClick={() => setMenuOpen((current) => !current)}
            >
              {menuOpen ? (
                <X size={20} aria-hidden="true" />
              ) : (
                <Menu size={20} aria-hidden="true" />
              )}
              <span className="sr-only">
                {menuOpen ? 'Cerrar menú' : 'Abrir menú'}
              </span>
            </button>
            <UserMenu />
          </div>
        </div>
      </header>
      <main className={styles.main} id="contenido">
        {children}
      </main>
    </div>
  );
}
