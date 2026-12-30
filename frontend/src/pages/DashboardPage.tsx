import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Calculator,
  FolderOpen,
  History,
  Package,
  Percent,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import {
  DASHBOARD_PERIODS,
  getDashboardAnalytics,
  getDashboardSummary,
  type DashboardPeriod,
} from '../api/dashboard.ts';
import { listPriceHistory } from '../api/price-history.ts';
import { useAuth } from '../auth/useAuth.ts';
import { Badge } from '../components/Badge.tsx';
import { Card } from '../components/Card.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import { ErrorState } from '../components/ErrorState.tsx';
import { MetricCard } from '../components/MetricCard.tsx';
import { Select } from '../components/Select.tsx';
import { Spinner } from '../components/Spinner.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '../components/Table.tsx';
import {
  CategoryMarginChart,
  DistributionChart,
  UpdatesChart,
} from '../dashboard/DashboardCharts.tsx';
import { dashboardKeys } from '../dashboard/dashboard-keys.ts';
import { changeTypeLabel, changeTypeVariant } from '../history/history-labels.ts';
import { priceHistoryKeys } from '../history/history-keys.ts';
import { formatDateTime } from '../lib/dates.ts';
import {
  formatCurrency,
  formatPercent,
} from '../products/product-money.ts';
import styles from './dashboard.module.css';

const PERIOD_OPTIONS = DASHBOARD_PERIODS.map((period) => ({
  value: String(period),
  label: `Últimos ${period} días`,
}));

const RECENT_HISTORY_PARAMS = {
  search: '',
  productId: '',
  changeType: '' as const,
  dateFrom: '',
  dateTo: '',
  batchId: '',
  page: 1,
  limit: 5,
  sortOrder: 'desc' as const,
};

function formatMetric(value: number | null, formatter: (value: number) => string) {
  return value === null ? '—' : formatter(value);
}

export function DashboardPage() {
  const { user } = useAuth();
  const [period, setPeriod] = useState<DashboardPeriod>(30);

  const summaryQuery = useQuery({
    queryKey: dashboardKeys.summary(),
    queryFn: ({ signal }) => getDashboardSummary(signal),
  });

  const analyticsQuery = useQuery({
    queryKey: dashboardKeys.analytics(period),
    queryFn: ({ signal }) => getDashboardAnalytics(period, signal),
  });

  const historyQuery = useQuery({
    queryKey: priceHistoryKeys.list(RECENT_HISTORY_PARAMS),
    queryFn: ({ signal }) => listPriceHistory(RECENT_HISTORY_PARAMS, signal),
  });

  const summary = summaryQuery.data;
  const analytics = analyticsQuery.data;
  const recentHistory = historyQuery.data?.data ?? [];
  const hasProducts = (summary?.totalProducts ?? 0) > 0;
  const hasActiveProducts = (summary?.activeProducts ?? 0) > 0;
  const updatesTotal =
    analytics?.updatesByDate.reduce((sum, item) => sum + item.total, 0) ?? 0;

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <p className={styles.kicker}>Inicio</p>
        <h1 className={styles.title}>Hola, {user?.name}</h1>
        <p className={styles.lead}>
          Revisá el estado actual de tu catálogo, la rentabilidad de tus
          productos y las últimas modificaciones de precios.
        </p>
      </header>

      {summaryQuery.isPending ? (
        <div className={styles.loading}>
          <Spinner label="Cargando indicadores" />
          <p>Cargando indicadores…</p>
        </div>
      ) : null}

      {summaryQuery.isError ? (
        <ErrorState
          message="No se pudieron cargar los indicadores comerciales."
          onRetry={() => {
            void summaryQuery.refetch();
          }}
        />
      ) : null}

      {summary ? (
        <>
          <section className={styles.metrics} aria-label="Indicadores comerciales">
            <MetricCard
              featured
              label="Margen promedio"
              value={formatMetric(summary.averageMargin, formatPercent)}
              hint={
                hasActiveProducts
                  ? `${summary.activeProducts} productos activos`
                  : 'Sin productos activos para calcular el promedio'
              }
              icon={<Percent size={18} />}
            />
            <MetricCard
              label="Productos activos"
              value={String(summary.activeProducts)}
              hint={`${summary.totalProducts} en catálogo · ${summary.inactiveProducts} inactivos`}
              icon={<Package size={18} />}
            />
            <MetricCard
              label="Ganancia unitaria promedio"
              value={formatMetric(summary.averageUnitProfit, formatCurrency)}
              hint="Promedio de precio de venta menos costo"
              icon={<Wallet size={18} />}
            />
            <MetricCard
              label="Productos con margen bajo"
              value={String(summary.lowMarginProducts)}
              hint={`${summary.negativeMarginProducts} con margen negativo · umbral ${summary.lowMarginThreshold} %`}
              icon={<AlertTriangle size={18} />}
            />
          </section>

          {!hasProducts ? (
            <Card>
              <EmptyState
                icon={<Package size={22} aria-hidden="true" />}
                title="Todavía no tenés productos"
                description="Creá el primer producto para empezar a medir la rentabilidad de tu catálogo."
                action={
                  <Link className={styles.primaryLink} to="/products">
                    Ir a productos
                  </Link>
                }
              />
            </Card>
          ) : null}

          {hasProducts && !hasActiveProducts ? (
            <Card>
              <EmptyState
                icon={<Package size={22} aria-hidden="true" />}
                title="No hay productos activos"
                description="Los indicadores de rentabilidad se calculan solo con productos activos."
                action={
                  <Link className={styles.primaryLink} to="/products">
                    Revisar productos
                  </Link>
                }
              />
            </Card>
          ) : null}
        </>
      ) : null}

      <section className={styles.charts}>
        <Card>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Actualizaciones de precios</h2>
              <p className={styles.sectionLead}>
                Cantidad de modificaciones registradas por día UTC. El período
                no cambia los indicadores actuales del catálogo.
              </p>
            </div>
            <div className={styles.period}>
              <Select
                id="dashboard-period"
                label="Período histórico"
                value={String(period)}
                options={PERIOD_OPTIONS}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (next === 7 || next === 30 || next === 90) {
                    setPeriod(next);
                  }
                }}
              />
            </div>
          </div>
          {analyticsQuery.isPending ? (
            <div className={styles.loading}>
              <Spinner label="Cargando actualizaciones" />
              <p>Cargando actualizaciones…</p>
            </div>
          ) : null}
          {analyticsQuery.isError ? (
            <ErrorState
              message="No se pudo cargar el gráfico de actualizaciones."
              onRetry={() => {
                void analyticsQuery.refetch();
              }}
            />
          ) : null}
          {analytics && updatesTotal === 0 ? (
            <EmptyState
              icon={<History size={22} aria-hidden="true" />}
              title="Sin modificaciones en este período"
              description="Cuando actualices precios, vas a ver acá la cantidad de cambios por día."
            />
          ) : null}
          {analytics && updatesTotal > 0 ? (
            <UpdatesChart data={analytics.updatesByDate} />
          ) : null}
        </Card>

        <Card>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Margen por categoría</h2>
              <p className={styles.sectionLead}>
                Promedio de los márgenes individuales de los productos activos.
              </p>
            </div>
          </div>
          {summaryQuery.isPending ? (
            <div className={styles.loading}>
              <Spinner label="Cargando margen por categoría" />
              <p>Cargando margen por categoría…</p>
            </div>
          ) : null}
          {summaryQuery.isError ? (
            <ErrorState
              message="No se pudo cargar el margen por categoría."
              onRetry={() => {
                void summaryQuery.refetch();
              }}
            />
          ) : null}
          {summary && summary.categoryMargins.items.length === 0 ? (
            <EmptyState
              icon={<FolderOpen size={22} aria-hidden="true" />}
              title="Sin categorías con productos activos"
              description="Cuando una categoría tenga productos activos, vas a ver su margen promedio."
            />
          ) : null}
          {summary && summary.categoryMargins.items.length > 0 ? (
            <>
              {summary.categoryMargins.truncated ? (
                <p className={styles.notice}>
                  El gráfico muestra {summary.categoryMargins.limit} de{' '}
                  {summary.categoryMargins.total} categorías con productos
                  activos, ordenadas por nombre.
                </p>
              ) : null}
              <CategoryMarginChart data={summary.categoryMargins.items} />
            </>
          ) : null}
        </Card>

        <Card>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Distribución de rentabilidad</h2>
              <p className={styles.sectionLead}>
                Saludable: margen mayor o igual a {summary?.lowMarginThreshold ?? 15}{' '}
                %. Bajo: entre 0 % y el umbral. Negativo: precio menor al costo.
              </p>
            </div>
          </div>
          {summaryQuery.isPending ? (
            <div className={styles.loading}>
              <Spinner label="Cargando distribución" />
              <p>Cargando distribución…</p>
            </div>
          ) : null}
          {summaryQuery.isError ? (
            <ErrorState
              message="No se pudo cargar la distribución de rentabilidad."
              onRetry={() => {
                void summaryQuery.refetch();
              }}
            />
          ) : null}
          {summary && !hasActiveProducts ? (
            <EmptyState
              icon={<TrendingUp size={22} aria-hidden="true" />}
              title="Sin productos activos"
              description="La distribución se calcula únicamente con productos activos."
            />
          ) : null}
          {summary && hasActiveProducts ? (
            <DistributionChart
              healthy={summary.profitabilityDistribution.healthy}
              low={summary.profitabilityDistribution.low}
              negative={summary.profitabilityDistribution.negative}
            />
          ) : null}
        </Card>
      </section>

      <section className={styles.tables}>
        <Card>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Productos para revisar</h2>
              <p className={styles.sectionLead}>
                Productos activos con margen inferior al umbral, ordenados del
                menor al mayor.
              </p>
            </div>
            <Link className={styles.textLink} to="/products">
              Ver productos
            </Link>
          </div>
          {summaryQuery.isPending ? (
            <div className={styles.loading}>
              <Spinner label="Cargando productos para revisar" />
              <p>Cargando productos para revisar…</p>
            </div>
          ) : null}
          {summaryQuery.isError ? (
            <ErrorState
              message="No se pudieron cargar los productos con margen bajo."
              onRetry={() => {
                void summaryQuery.refetch();
              }}
            />
          ) : null}
          {summary && summary.lowMarginProductItems.length === 0 && hasActiveProducts ? (
            <p className={styles.positive}>
              Ningún producto activo está por debajo del umbral de margen.
            </p>
          ) : null}
          {summary && summary.lowMarginProductItems.length === 0 && !hasActiveProducts ? (
            <EmptyState
              icon={<AlertTriangle size={22} aria-hidden="true" />}
              title="Sin productos para revisar"
              description="Cuando haya productos activos con margen bajo, van a aparecer en esta tabla."
            />
          ) : null}
          {summary && summary.lowMarginProductItems.length > 0 ? (
            <Table caption="Productos con margen bajo">
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Producto</TableHeaderCell>
                  <TableHeaderCell>Categoría</TableHeaderCell>
                  <TableHeaderCell>Costo</TableHeaderCell>
                  <TableHeaderCell>Precio de venta</TableHeaderCell>
                  <TableHeaderCell>Margen</TableHeaderCell>
                  <TableHeaderCell>Acción</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {summary.lowMarginProductItems.map((product) => (
                  <TableRow key={product.publicId}>
                    <TableCell>{product.name}</TableCell>
                    <TableCell>{product.category.name}</TableCell>
                    <TableCell>{formatCurrency(product.costPrice)}</TableCell>
                    <TableCell>{formatCurrency(product.salePrice)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={product.profitMargin < 0 ? 'danger' : 'warning'}
                      >
                        {product.profitMargin < 0
                          ? `Pérdida ${formatPercent(product.profitMargin)}`
                          : formatPercent(product.profitMargin)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Link
                        className={styles.textLink}
                        to={`/products?edit=${product.publicId}`}
                      >
                        Editar
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
        </Card>

        <Card>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Últimas modificaciones</h2>
              <p className={styles.sectionLead}>
                Las cinco modificaciones de precios más recientes.
              </p>
            </div>
            <Link className={styles.textLink} to="/history">
              Ver historial
            </Link>
          </div>
          {historyQuery.isPending ? (
            <div className={styles.loading}>
              <Spinner label="Cargando historial" />
              <p>Cargando historial…</p>
            </div>
          ) : null}
          {historyQuery.isError ? (
            <ErrorState
              message="No se pudieron cargar las últimas modificaciones."
              onRetry={() => {
                void historyQuery.refetch();
              }}
            />
          ) : null}
          {historyQuery.data && recentHistory.length === 0 ? (
            <EmptyState
              icon={<History size={22} aria-hidden="true" />}
              title="Todavía no hay historial"
              description="Las modificaciones de costo o precio van a quedar registradas acá."
            />
          ) : null}
          {recentHistory.length > 0 ? (
            <Table caption="Últimas modificaciones de precios">
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Producto</TableHeaderCell>
                  <TableHeaderCell>Precio anterior</TableHeaderCell>
                  <TableHeaderCell>Precio nuevo</TableHeaderCell>
                  <TableHeaderCell>Tipo</TableHeaderCell>
                  <TableHeaderCell>Fecha</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {recentHistory.map((item) => (
                  <TableRow key={item.publicId}>
                    <TableCell>
                      {item.product.name}
                      {item.costChangedOnly ? (
                        <span className={styles.muted}> · Solo costo</span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {formatCurrency(item.previousSalePrice)}
                    </TableCell>
                    <TableCell>{formatCurrency(item.newSalePrice)}</TableCell>
                    <TableCell>
                      <Badge variant={changeTypeVariant(item.changeType)}>
                        {changeTypeLabel(item.changeType)}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatDateTime(item.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
        </Card>
      </section>

      <section className={styles.shortcuts} aria-label="Accesos rápidos">
        <Link className={styles.shortcut} to="/products">
          <Package size={18} aria-hidden="true" />
          Productos
        </Link>
        <Link className={styles.shortcut} to="/categories">
          <FolderOpen size={18} aria-hidden="true" />
          Categorías
        </Link>
        <Link className={styles.shortcut} to="/calculator">
          <Calculator size={18} aria-hidden="true" />
          Calculadora
        </Link>
        <Link className={styles.shortcut} to="/pricing">
          <Percent size={18} aria-hidden="true" />
          Actualización de precios
        </Link>
        <Link className={styles.shortcut} to="/history">
          <History size={18} aria-hidden="true" />
          Historial
        </Link>
      </section>
    </div>
  );
}
