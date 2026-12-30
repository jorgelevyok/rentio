import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CategoryMarginItem,
  DailyPriceUpdate,
} from '../api/dashboard.ts';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '../components/Table.tsx';
import { formatUtcDay, formatUtcDayLong } from '../lib/dates.ts';
import { formatPercent } from '../products/product-money.ts';
import styles from '../pages/dashboard.module.css';

const HEALTHY_COLOR = '#176b34';
const LOW_COLOR = '#c48a00';
const NEGATIVE_COLOR = '#9b1c1c';
const BAR_COLOR = '#111111';

type UpdatesChartProps = {
  data: DailyPriceUpdate[];
};

type CategoryChartProps = {
  data: CategoryMarginItem[];
};

type DistributionChartProps = {
  healthy: number;
  low: number;
  negative: number;
};

export function UpdatesChart({ data }: UpdatesChartProps) {
  return (
    <div className={styles.chartBlock}>
      <div className={styles.chart}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#ececec" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={formatUtcDay}
              tick={{ fontSize: 12 }}
              interval="preserveStartEnd"
            />
            <YAxis allowDecimals={false} tick={{ fontSize: 12 }} width={32} />
            <Tooltip content={<UpdatesTooltip />} />
            <Bar
              dataKey="total"
              name="Modificaciones"
              fill={BAR_COLOR}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className={styles.dataDetails}>
        <summary>Ver datos del gráfico</summary>
        <Table caption="Actualizaciones de precios por día UTC">
          <TableHead>
            <TableRow>
              <TableHeaderCell>Fecha</TableHeaderCell>
              <TableHeaderCell>Total</TableHeaderCell>
              <TableHeaderCell>Manual</TableHeaderCell>
              <TableHeaderCell>Calculadora</TableHeaderCell>
              <TableHeaderCell>Masiva</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.map((item) => (
              <TableRow key={item.date}>
                <TableCell>{formatUtcDayLong(item.date)}</TableCell>
                <TableCell>{item.total}</TableCell>
                <TableCell>{item.manual}</TableCell>
                <TableCell>{item.calculator}</TableCell>
                <TableCell>{item.bulkUpdate}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </details>
    </div>
  );
}

export function CategoryMarginChart({ data }: CategoryChartProps) {
  const margins = data.map((item) => item.averageMargin);
  const min = Math.min(0, ...margins);
  const max = Math.max(0, ...margins);
  const padding = Math.max(5, Math.abs(max - min) * 0.1);

  return (
    <div className={styles.chartBlock}>
      <div className={styles.chartTall}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 8, right: 16, left: 8, bottom: 0 }}
          >
            <CartesianGrid stroke="#ececec" horizontal={false} />
            <XAxis
              type="number"
              domain={[min < 0 ? min - padding : 0, max + padding]}
              tickFormatter={(value: number) => `${value} %`}
              tick={{ fontSize: 12 }}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={96}
              tick={{ fontSize: 12 }}
            />
            <Tooltip content={<CategoryTooltip />} />
            <Bar
              dataKey="averageMargin"
              name="Margen promedio"
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
            >
              {data.map((item) => (
                <Cell
                  key={item.publicId}
                  fill={item.averageMargin < 0 ? NEGATIVE_COLOR : BAR_COLOR}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className={styles.dataDetails}>
        <summary>Ver datos del gráfico</summary>
        <Table caption="Margen promedio por categoría">
          <TableHead>
            <TableRow>
              <TableHeaderCell>Categoría</TableHeaderCell>
              <TableHeaderCell>Productos activos</TableHeaderCell>
              <TableHeaderCell>Margen promedio</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.map((item) => (
              <TableRow key={item.publicId}>
                <TableCell>{item.name}</TableCell>
                <TableCell>{item.activeProducts}</TableCell>
                <TableCell>{formatPercent(item.averageMargin)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </details>
    </div>
  );
}

export function DistributionChart({
  healthy,
  low,
  negative,
}: DistributionChartProps) {
  const total = healthy + low + negative;
  const data = [
    { name: 'Saludable', value: healthy, color: HEALTHY_COLOR },
    { name: 'Bajo', value: low, color: LOW_COLOR },
    { name: 'Negativo', value: negative, color: NEGATIVE_COLOR },
  ];

  return (
    <div className={styles.chartBlock}>
      <div className={styles.donutLayout}>
        <div className={styles.chart}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius="58%"
                outerRadius="80%"
                paddingAngle={2}
                isAnimationActive={false}
              >
                {data.map((item) => (
                  <Cell key={item.name} fill={item.color} />
                ))}
              </Pie>
              <Tooltip content={<DistributionTooltip total={total} />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className={styles.legend}>
          {data.map((item) => (
            <li key={item.name}>
              <span
                className={styles.swatch}
                style={{ background: item.color }}
                aria-hidden="true"
              />
              <span>
                {item.name}: {item.value} (
                {total === 0 ? '0 %' : formatPercent((item.value / total) * 100)}
                )
              </span>
            </li>
          ))}
        </ul>
      </div>
      <details className={styles.dataDetails}>
        <summary>Ver datos del gráfico</summary>
        <Table caption="Distribución de rentabilidad">
          <TableHead>
            <TableRow>
              <TableHeaderCell>Grupo</TableHeaderCell>
              <TableHeaderCell>Productos</TableHeaderCell>
              <TableHeaderCell>Porcentaje</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.map((item) => (
              <TableRow key={item.name}>
                <TableCell>{item.name}</TableCell>
                <TableCell>{item.value}</TableCell>
                <TableCell>
                  {total === 0
                    ? '0 %'
                    : formatPercent((item.value / total) * 100)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </details>
    </div>
  );
}

function UpdatesTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload: DailyPriceUpdate }>;
}) {
  const item = payload?.[0]?.payload;

  if (!active || !item) {
    return null;
  }

  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipTitle}>{formatUtcDayLong(item.date)} UTC</p>
      <p>Total: {item.total}</p>
      <p>Manual: {item.manual}</p>
      <p>Calculadora: {item.calculator}</p>
      <p>Masiva: {item.bulkUpdate}</p>
    </div>
  );
}

function CategoryTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload: CategoryMarginItem }>;
}) {
  const item = payload?.[0]?.payload;

  if (!active || !item) {
    return null;
  }

  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipTitle}>{item.name}</p>
      <p>Margen promedio: {formatPercent(item.averageMargin)}</p>
      <p>Productos activos: {item.activeProducts}</p>
    </div>
  );
}

function DistributionTooltip({
  active,
  payload,
  total,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload: { name: string; value: number } }>;
  total: number;
}) {
  const item = payload?.[0]?.payload;

  if (!active || !item) {
    return null;
  }

  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipTitle}>{item.name}</p>
      <p>
        {item.value} productos (
        {total === 0 ? '0 %' : formatPercent((item.value / total) * 100)})
      </p>
    </div>
  );
}
