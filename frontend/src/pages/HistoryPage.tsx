import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { History, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { listProducts } from '../api/products.ts';
import {
  listPriceHistory,
  type PriceChangeType,
  type PriceHistoryListParams,
  type PriceHistorySortOrder,
} from '../api/price-history.ts';
import { Badge } from '../components/Badge.tsx';
import { Button } from '../components/Button.tsx';
import { Card } from '../components/Card.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import { ErrorState } from '../components/ErrorState.tsx';
import { Input } from '../components/Input.tsx';
import { Pagination } from '../components/Pagination.tsx';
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
import { HistoryDetailModal } from '../history/HistoryDetailModal.tsx';
import { changeTypeLabel, changeTypeVariant } from '../history/history-labels.ts';
import { priceHistoryKeys } from '../history/history-keys.ts';
import { formatDateTime } from '../lib/dates.ts';
import { productKeys } from '../products/product-keys.ts';
import {
  formatCurrency,
  formatPercent,
} from '../products/product-money.ts';
import styles from './history.module.css';

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;

const TYPE_OPTIONS = [
  { value: '', label: 'Todos los tipos' },
  { value: 'MANUAL', label: 'Manual' },
  { value: 'CALCULATOR', label: 'Calculadora' },
  { value: 'BULK_UPDATE', label: 'Actualización masiva' },
];

const SORT_OPTIONS = [
  { value: 'desc', label: 'Más recientes' },
  { value: 'asc', label: 'Más antiguos' },
];

function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

function parseChangeType(value: string | null): PriceChangeType | '' {
  if (
    value === 'MANUAL' ||
    value === 'CALCULATOR' ||
    value === 'BULK_UPDATE'
  ) {
    return value;
  }

  return '';
}

function parseSortOrder(value: string | null): PriceHistorySortOrder {
  return value === 'asc' ? 'asc' : 'desc';
}

function readListParams(searchParams: URLSearchParams): PriceHistoryListParams {
  return {
    search: searchParams.get('search')?.trim() ?? '',
    productId: searchParams.get('productId')?.trim() ?? '',
    changeType: parseChangeType(searchParams.get('changeType')),
    dateFrom: searchParams.get('dateFrom')?.trim() ?? '',
    dateTo: searchParams.get('dateTo')?.trim() ?? '',
    batchId: searchParams.get('batchId')?.trim() ?? '',
    page: parsePage(searchParams.get('page')),
    limit: PAGE_SIZE,
    sortOrder: parseSortOrder(searchParams.get('sortOrder')),
  };
}

function writeListParams(params: PriceHistoryListParams): URLSearchParams {
  const next = new URLSearchParams();

  if (params.search.length > 0) {
    next.set('search', params.search);
  }

  if (params.productId.length > 0) {
    next.set('productId', params.productId);
  }

  if (params.changeType.length > 0) {
    next.set('changeType', params.changeType);
  }

  if (params.dateFrom.length > 0) {
    next.set('dateFrom', params.dateFrom);
  }

  if (params.dateTo.length > 0) {
    next.set('dateTo', params.dateTo);
  }

  if (params.batchId.length > 0) {
    next.set('batchId', params.batchId);
  }

  if (params.page > 1) {
    next.set('page', String(params.page));
  }

  if (params.sortOrder !== 'desc') {
    next.set('sortOrder', params.sortOrder);
  }

  return next;
}

export function HistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const listParams = useMemo(
    () => readListParams(searchParams),
    [searchParams],
  );
  const [draftSearch, setDraftSearch] = useState<string | null>(null);
  const [seenUrlSearch, setSeenUrlSearch] = useState(listParams.search);
  const searchInput = draftSearch ?? listParams.search;
  const [detailId, setDetailId] = useState<string | null>(null);
  const [draftBatch, setDraftBatch] = useState<string | null>(null);
  const batchInput = draftBatch ?? listParams.batchId;

  if (listParams.search !== seenUrlSearch) {
    setSeenUrlSearch(listParams.search);
    setDraftSearch(null);
  }

  useEffect(() => {
    if (draftSearch === null) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      const nextSearch = draftSearch.trim();

      if (nextSearch === listParams.search) {
        setDraftSearch(null);
        return;
      }

      setSearchParams(
        writeListParams({
          ...listParams,
          search: nextSearch,
          page: 1,
        }),
      );
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [draftSearch, listParams, setSearchParams]);

  useEffect(() => {
    if (draftBatch === null) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      const nextBatch = draftBatch.trim();

      if (nextBatch === listParams.batchId) {
        setDraftBatch(null);
        return;
      }

      if (nextBatch.length > 0 && !isUuid(nextBatch)) {
        return;
      }

      setSearchParams(
        writeListParams({
          ...listParams,
          batchId: nextBatch,
          page: 1,
        }),
      );
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [draftBatch, listParams, setSearchParams]);

  const historyQuery = useQuery({
    queryKey: priceHistoryKeys.list(listParams),
    queryFn: ({ signal }) => listPriceHistory(listParams, signal),
    placeholderData: keepPreviousData,
  });

  const productsQuery = useQuery({
    queryKey: productKeys.list({
      search: '',
      categoryId: '',
      status: 'all',
      page: 1,
      limit: 100,
      sortBy: 'name',
      sortOrder: 'asc',
    }),
    queryFn: ({ signal }) =>
      listProducts(
        {
          search: '',
          categoryId: '',
          status: 'all',
          page: 1,
          limit: 100,
          sortBy: 'name',
          sortOrder: 'asc',
        },
        signal,
      ),
  });

  const history = historyQuery.data?.data ?? [];
  const meta = historyQuery.data?.meta;
  const products = productsQuery.data?.data ?? [];
  const hasFilters =
    listParams.search.length > 0 ||
    listParams.productId.length > 0 ||
    listParams.changeType.length > 0 ||
    listParams.dateFrom.length > 0 ||
    listParams.dateTo.length > 0 ||
    listParams.batchId.length > 0;
  const isInitialLoading = historyQuery.isPending && !historyQuery.data;
  const showEmpty =
    !isInitialLoading &&
    !historyQuery.isError &&
    history.length === 0 &&
    !hasFilters;
  const showNoResults =
    !isInitialLoading &&
    !historyQuery.isError &&
    history.length === 0 &&
    hasFilters;

  const productOptions = [
    { value: '', label: 'Todos los productos' },
    ...products.map((product) => ({
      value: product.publicId,
      label: product.sku ? `${product.name} · ${product.sku}` : product.name,
    })),
  ];

  if (
    listParams.productId.length > 0 &&
    !productOptions.some((option) => option.value === listParams.productId)
  ) {
    productOptions.push({
      value: listParams.productId,
      label: 'Producto seleccionado',
    });
  }

  function updateParams(patch: Partial<PriceHistoryListParams>) {
    setSearchParams(writeListParams({ ...listParams, ...patch }));
  }

  function clearFilters() {
    setDraftSearch(null);
    setDraftBatch(null);
    setSearchParams(new URLSearchParams());
  }

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <p className={styles.kicker}>Comercial</p>
        <h1 className={styles.title}>Historial de precios</h1>
        <p className={styles.lead}>
          Consultá las modificaciones de costo y precio de venta. Los registros
          son inmutables y muestran el nombre actual del producto.
        </p>
      </header>

      <Card>
        <div className={styles.toolbar}>
          <div className={styles.search}>
            <Input
              id="history-search"
              label="Buscar por producto o SKU"
              value={searchInput}
              onChange={(event) => setDraftSearch(event.target.value)}
              placeholder="Ej. Yerba o YER-01"
            />
          </div>
          <Select
            id="history-type"
            label="Tipo de modificación"
            value={listParams.changeType}
            options={TYPE_OPTIONS}
            onChange={(event) =>
              updateParams({
                changeType: parseChangeType(event.target.value),
                page: 1,
              })
            }
          />
          <Select
            id="history-product"
            label="Producto"
            value={listParams.productId}
            options={productOptions}
            onChange={(event) =>
              updateParams({ productId: event.target.value, page: 1 })
            }
          />
          <Input
            id="history-date-from"
            label="Fecha desde"
            type="date"
            value={listParams.dateFrom}
            onChange={(event) =>
              updateParams({ dateFrom: event.target.value, page: 1 })
            }
          />
          <Input
            id="history-date-to"
            label="Fecha hasta"
            type="date"
            value={listParams.dateTo}
            onChange={(event) =>
              updateParams({ dateTo: event.target.value, page: 1 })
            }
          />
          <Input
            id="history-batch"
            label="Lote"
            value={batchInput}
            onChange={(event) => setDraftBatch(event.target.value)}
            placeholder="UUID del lote"
            error={
              batchInput.length > 0 && !isUuid(batchInput)
                ? 'Ingresá un UUID de lote válido'
                : undefined
            }
          />
          <Select
            id="history-sort"
            label="Ordenar por fecha"
            value={listParams.sortOrder}
            options={SORT_OPTIONS}
            onChange={(event) =>
              updateParams({
                sortOrder: parseSortOrder(event.target.value),
                page: 1,
              })
            }
          />
        </div>

        <div className={styles.toolbarActions}>
          <Button variant="outline" onClick={clearFilters} disabled={!hasFilters}>
            Limpiar filtros
          </Button>
          {meta ? (
            <p className={styles.total}>
              {meta.total === 1
                ? '1 modificación'
                : `${meta.total} modificaciones`}
            </p>
          ) : null}
        </div>

        {isInitialLoading ? (
          <div className={styles.loading}>
            <Spinner label="Cargando historial" />
            <p>Cargando historial…</p>
          </div>
        ) : null}

        {historyQuery.isError ? (
          <ErrorState
            message="No se pudo cargar el historial de precios."
            onRetry={() => {
              void historyQuery.refetch();
            }}
          />
        ) : null}

        {showEmpty ? (
          <EmptyState
            icon={<History size={22} aria-hidden="true" />}
            title="Todavía no hay historial"
            description="Cuando modifiques costos o precios, los cambios van a quedar registrados acá."
          />
        ) : null}

        {showNoResults ? (
          <EmptyState
            icon={<Search size={22} aria-hidden="true" />}
            title="No encontramos modificaciones"
            description="Probá con otra búsqueda o limpiá los filtros para ver el historial completo."
          />
        ) : null}

        {!isInitialLoading && !historyQuery.isError && history.length > 0 ? (
          <>
            <Table caption="Historial de modificaciones de precios">
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Producto</TableHeaderCell>
                  <TableHeaderCell>Precio anterior</TableHeaderCell>
                  <TableHeaderCell>Precio nuevo</TableHeaderCell>
                  <TableHeaderCell>Variación</TableHeaderCell>
                  <TableHeaderCell>Tipo</TableHeaderCell>
                  <TableHeaderCell>Fecha</TableHeaderCell>
                  <TableHeaderCell>Acción</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {history.map((item) => (
                  <TableRow key={item.publicId}>
                    <TableCell>
                      <div className={styles.productCell}>
                        <span>{item.product.name}</span>
                        {item.product.sku ? (
                          <span className={styles.sku}>
                            SKU {item.product.sku}
                          </span>
                        ) : null}
                        {item.product.deleted ? (
                          <span className={styles.sku}>Producto eliminado</span>
                        ) : null}
                        {item.costChangedOnly ? (
                          <span className={styles.sku}>
                            Solo cambió el costo: {formatCurrency(item.previousCostPrice)}{' '}
                            → {formatCurrency(item.newCostPrice)}
                          </span>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      {formatCurrency(item.previousSalePrice)}
                    </TableCell>
                    <TableCell>{formatCurrency(item.newSalePrice)}</TableCell>
                    <TableCell>
                      {item.salePriceChangePercent === null
                        ? '—'
                        : formatPercent(item.salePriceChangePercent)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={changeTypeVariant(item.changeType)}>
                        {changeTypeLabel(item.changeType)}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatDateTime(item.createdAt)}</TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        onClick={() => setDetailId(item.publicId)}
                      >
                        Ver detalle
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {meta && meta.totalPages > 1 ? (
              <div className={styles.pagination}>
                <Pagination
                  page={listParams.page}
                  totalPages={meta.totalPages}
                  onPageChange={(page) => updateParams({ page })}
                />
              </div>
            ) : null}
          </>
        ) : null}
      </Card>

      <HistoryDetailModal
        publicId={detailId}
        onClose={() => setDetailId(null)}
      />
    </div>
  );
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}
