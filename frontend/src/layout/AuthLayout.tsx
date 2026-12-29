import type { ReactNode } from 'react';
import { Calculator, History, Package } from 'lucide-react';
import { Logo } from '../brand/Logo.tsx';
import styles from './AuthLayout.module.css';

type AuthLayoutProps = {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
};

export function AuthLayout({
  title,
  description,
  children,
  footer,
}: AuthLayoutProps) {
  return (
    <div className={styles.page}>
      <aside className={styles.brandPanel}>
        <Logo tone="light" />
        <div className={styles.brandCopy}>
          <p className={styles.kicker}>Rentabilidad comercial</p>
          <h1 className={styles.headline}>
            Precios, márgenes y catálogo en un solo lugar.
          </h1>
          <p className={styles.lead}>
            Rentio está pensado para ordenar productos, calcular rentabilidad y
            actualizar precios con criterio.
          </p>
          <ul className={styles.points}>
            <li className={styles.point}>
              <span className={styles.pointIcon}>
                <Package size={16} aria-hidden="true" />
              </span>
              Catálogo de productos y categorías
            </li>
            <li className={styles.point}>
              <span className={styles.pointIcon}>
                <Calculator size={16} aria-hidden="true" />
              </span>
              Cálculo de márgenes y precios
            </li>
            <li className={styles.point}>
              <span className={styles.pointIcon}>
                <History size={16} aria-hidden="true" />
              </span>
              Historial de actualizaciones
            </li>
          </ul>
        </div>
        <p className={styles.lead}>Una herramienta clara para decidir mejor.</p>
      </aside>
      <main className={styles.formPanel}>
        <section className={styles.card}>
          <div>
            <h2 className={styles.title}>{title}</h2>
            <p className={styles.description}>{description}</p>
          </div>
          {children}
          <div className={styles.footer}>{footer}</div>
        </section>
      </main>
    </div>
  );
}
