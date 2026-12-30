import { useQuery } from '@tanstack/react-query';
import { getPriceHistory } from '../api/price-history.ts';
import { Badge } from '../components/Badge.tsx';
import { Button } from '../components/Button.tsx';
import { ErrorState } from '../components/ErrorState.tsx';
import { Modal } from '../components/Modal.tsx';
import { Spinner } from '../components/Spinner.tsx';
import { formatDateTime } from '../lib/dates.ts';
import {
  formatCurrency,
  formatPercent,
} from '../products/product-money.ts';
import { changeTypeLabel, changeTypeVariant } from './history-labels.ts';
import { priceHistoryKeys } from './history-keys.ts';
import styles from '../pages/history.module.css';

type HistoryDetailModalProps = {
  publicId: string | null;
  onClose: () => void;
};

export function HistoryDetailModal({
  publicId,
  onClose,
}: HistoryDetailModalProps) {
  const detailQuery = useQuery({
    queryKey: priceHistoryKeys.detail(publicId ?? ''),
    queryFn: ({ signal }) => getPriceHistory(publicId ?? '', signal),
    enabled: publicId !== null,
  });

  const detail = detailQuery.data;

  return (
    <Modal
      open={publicId !== null}
      title="Detalle de la modificación"
      size="wide"
      onClose={onClose}
      actions={
        <Button variant="outline" onClick={onClose}>
          Cerrar
        </Button>
      }
    >
      {detailQuery.isPending ? (
        <div className={styles.loading}>
          <Spinner label="Cargando detalle" />
          <p>Cargando detalle…</p>
        </div>
      ) : null}
      {detailQuery.isError ? (
        <ErrorState
          message="No se pudo cargar el detalle histórico."
          onRetry={() => {
            void detailQuery.refetch();
          }}
        />
      ) : null}
      {detail ? (
        <div className={styles.detail}>
          <div className={styles.detailHeader}>
            <div>
              <p className={styles.detailName}>{detail.product.name}</p>
              {detail.product.sku ? (
                <p className={styles.muted}>SKU {detail.product.sku}</p>
              ) : null}
              {detail.product.deleted ? (
                <p className={styles.muted}>
                  Este producto está eliminado del catálogo. El historial se
                  conserva y muestra su nombre actual.
                </p>
              ) : (
                <p className={styles.muted}>
                  El nombre corresponde al producto actual, no a un registro
                  histórico del nombre.
                </p>
              )}
            </div>
            <Badge variant={changeTypeVariant(detail.changeType)}>
              {changeTypeLabel(detail.changeType)}
            </Badge>
          </div>
          <dl className={styles.meta}>
            <div>
              <dt>Fecha</dt>
              <dd>{formatDateTime(detail.createdAt)}</dd>
            </div>
            <div>
              <dt>Motivo</dt>
              <dd>{detail.reason ?? 'Sin motivo registrado'}</dd>
            </div>
            {detail.batchId ? (
              <div>
                <dt>Lote</dt>
                <dd>{detail.batchId}</dd>
              </div>
            ) : null}
          </dl>
          <div className={styles.compare}>
            <CompareRow
              label="Costo"
              previous={formatCurrency(detail.previousCostPrice)}
              next={formatCurrency(detail.newCostPrice)}
              moneyChange={detail.costPriceChange}
              percentChange={detail.costPriceChangePercent}
            />
            <CompareRow
              label="Precio de venta"
              previous={formatCurrency(detail.previousSalePrice)}
              next={formatCurrency(detail.newSalePrice)}
              moneyChange={detail.salePriceChange}
              percentChange={detail.salePriceChangePercent}
            />
            <CompareRow
              label="Ganancia unitaria"
              previous={formatCurrency(detail.previousUnitProfit)}
              next={formatCurrency(detail.newUnitProfit)}
              moneyChange={detail.newUnitProfit - detail.previousUnitProfit}
              percentChange={null}
              unavailablePercent={false}
            />
            <CompareRow
              label="Margen de ganancia"
              previous={formatPercent(detail.previousProfitMargin)}
              next={formatPercent(detail.newProfitMargin)}
              moneyChange={null}
              percentChange={
                detail.newProfitMargin - detail.previousProfitMargin
              }
              percentSuffix=" pp"
            />
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

function CompareRow({
  label,
  previous,
  next,
  moneyChange,
  percentChange,
  percentSuffix = ' %',
  unavailablePercent = true,
}: {
  label: string;
  previous: string;
  next: string;
  moneyChange: number | null;
  percentChange: number | null;
  percentSuffix?: string;
  unavailablePercent?: boolean;
}) {
  return (
    <div className={styles.compareRow}>
      <p className={styles.compareLabel}>{label}</p>
      <p>
        <span className={styles.muted}>Anterior</span> {previous}
      </p>
      <p>
        <span className={styles.muted}>Nuevo</span> {next}
      </p>
      <p className={changeClass(moneyChange ?? percentChange)}>
        {formatChange(
          moneyChange,
          percentChange,
          percentSuffix,
          unavailablePercent,
        )}
      </p>
    </div>
  );
}

function formatChange(
  moneyChange: number | null,
  percentChange: number | null,
  percentSuffix: string,
  unavailablePercent: boolean,
): string {
  if (moneyChange === 0 && (percentChange === 0 || percentChange === null)) {
    return 'Sin cambios';
  }

  const parts: string[] = [];

  if (moneyChange !== null) {
    parts.push(`${moneyChange > 0 ? '+' : ''}${formatCurrency(moneyChange)}`);
  }

  if (percentChange === null && unavailablePercent) {
    parts.push('variación porcentual no disponible');
  } else if (percentChange !== null) {
    const formatted =
      percentSuffix === ' pp'
        ? `${percentChange > 0 ? '+' : ''}${formatPercent(percentChange).replace(' %', '')} pp`
        : `${percentChange > 0 ? '+' : ''}${formatPercent(percentChange)}`;
    parts.push(formatted);
  }

  return parts.join(' · ');
}

function changeClass(value: number | null): string {
  if (value === null || value === 0) {
    return styles.neutralChange;
  }

  return value > 0 ? styles.upChange : styles.downChange;
}
