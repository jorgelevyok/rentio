import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cx } from '../lib/cx.ts';
import styles from './Pagination.module.css';

type PaginationProps = {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
};

function getVisiblePages(page: number, totalPages: number): number[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, start + 4);
  const adjustedStart = Math.max(1, end - 4);

  return Array.from(
    { length: end - adjustedStart + 1 },
    (_, index) => adjustedStart + index,
  );
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
}: PaginationProps) {
  const pages = getVisiblePages(page, totalPages);
  const isFirst = page <= 1;
  const isLast = page >= totalPages || totalPages === 0;

  return (
    <nav className={styles.nav} aria-label="Paginación">
      <button
        className={styles.control}
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={isFirst}
      >
        <ChevronLeft size={16} aria-hidden="true" />
        Anterior
      </button>
      <div className={styles.pages}>
        {pages.map((pageNumber) => (
          <button
            key={pageNumber}
            className={cx(
              styles.page,
              pageNumber === page ? styles.current : undefined,
            )}
            type="button"
            aria-current={pageNumber === page ? 'page' : undefined}
            aria-label={`Página ${pageNumber}`}
            onClick={() => onPageChange(pageNumber)}
          >
            {pageNumber}
          </button>
        ))}
      </div>
      <button
        className={styles.control}
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={isLast}
      >
        Siguiente
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}
