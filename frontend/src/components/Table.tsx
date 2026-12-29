import type {
  ReactNode,
  TableHTMLAttributes,
  TdHTMLAttributes,
  ThHTMLAttributes,
} from 'react';
import styles from './Table.module.css';

type TableProps = TableHTMLAttributes<HTMLTableElement> & {
  caption?: string;
  children: ReactNode;
};

export function Table({ caption, children, ...props }: TableProps) {
  return (
    <div className={styles.wrap}>
      <table className={styles.table} {...props}>
        {caption ? (
          <caption className={styles.caption}>{caption}</caption>
        ) : null}
        {children}
      </table>
    </div>
  );
}

export function TableHead({ children }: { children: ReactNode }) {
  return <thead>{children}</thead>;
}

export function TableBody({ children }: { children: ReactNode }) {
  return <tbody>{children}</tbody>;
}

export function TableRow({ children }: { children: ReactNode }) {
  return <tr className={styles.row}>{children}</tr>;
}

export function TableHeaderCell({
  children,
  ...props
}: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th className={styles.headerCell} scope="col" {...props}>
      {children}
    </th>
  );
}

export function TableCell({
  children,
  ...props
}: TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={styles.cell} {...props}>
      {children}
    </td>
  );
}
