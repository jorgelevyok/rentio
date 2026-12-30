import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Percent } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { listAllCategories } from '../api/categories.ts';
import { listProducts } from '../api/products.ts';
import {
  applyBulkUpdate,
  previewBulkUpdate,
  type BulkPreviewResult,
} from '../api/pricing.ts';
import { ApiError } from '../api/types.ts';
import { categoryKeys } from '../categories/category-keys.ts';
import { Badge } from '../components/Badge.tsx';
import { Button } from '../components/Button.tsx';
import { Card } from '../components/Card.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import { ErrorState } from '../components/ErrorState.tsx';
import { Input } from '../components/Input.tsx';
import { Modal } from '../components/Modal.tsx';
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
import { useToast } from '../components/useToast.ts';
import { productKeys } from '../products/product-keys.ts';
import { invalidateCommercialQueries } from '../query/invalidate-commercial.ts';
import {
  formatCurrency,
  formatPercent,
  parseMoneyInput,
} from '../products/product-money.ts';
import { bulkFormSchema, type BulkFormValues } from '../pricing/bulk-schema.ts';
import styles from './pricing.module.css';

const PAGE_SIZE = 8;
const EMPTY_PRODUCT_IDS: string[] = [];

const SCOPE_OPTIONS = [
  { value: 'ALL_ACTIVE', label: 'Todos los productos activos' },
  { value: 'CATEGORY', label: 'Productos activos de una categoría' },
  { value: 'PRODUCTS', label: 'Productos específicos' },
] as const;

const OPERATION_OPTIONS = [
  { value: 'INCREASE', label: 'Incrementar precios' },
  { value: 'DECREASE', label: 'Reducir precios' },
] as const;

export function PricingPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [productSearch, setProductSearch] = useState('');
  const [productPage, setProductPage] = useState(1);
  const [preview, setPreview] = useState<BulkPreviewResult | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<BulkFormValues>({
    resolver: zodResolver(bulkFormSchema),
    defaultValues: {
      scope: 'ALL_ACTIVE',
      categoryId: '',
      productIds: [],
      operation: 'INCREASE',
      percentage: '10',
      reason: '',
    },
  });

  const scope = useWatch({ control, name: 'scope' });
  const categoryId = useWatch({ control, name: 'categoryId' }) ?? '';
  const productIds =
    useWatch({ control, name: 'productIds' }) ?? EMPTY_PRODUCT_IDS;
  const operation = useWatch({ control, name: 'operation' });
  const percentage = useWatch({ control, name: 'percentage' }) ?? '';
  const reason = useWatch({ control, name: 'reason' }) ?? '';

  const previewSignature = useMemo(
    () =>
      JSON.stringify({
        scope,
        categoryId,
        productIds,
        operation,
        percentage,
        reason,
      }),
    [scope, categoryId, productIds, operation, percentage, reason],
  );
  const [activeSignature, setActiveSignature] = useState<string | null>(null);
  const [expiredToken, setExpiredToken] = useState<string | null>(null);
  const previewIsCurrent =
    preview !== null &&
    activeSignature !== null &&
    previewSignature === activeSignature;
  const previewExpired =
    previewIsCurrent &&
    preview !== null &&
    expiredToken === preview.previewToken;

  useEffect(() => {
    if (!previewIsCurrent || preview === null) {
      return;
    }

    const expiresAt = Date.parse(preview.expiresAt);
    const delay = Math.max(expiresAt - Date.now(), 0);
    const timeout = window.setTimeout(() => {
      setExpiredToken(preview.previewToken);
    }, delay);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [preview, previewIsCurrent]);

  const categoriesQuery = useQuery({
    queryKey: categoryKeys.options(),
    queryFn: ({ signal }) => listAllCategories(signal),
  });

  const productsQuery = useQuery({
    queryKey: productKeys.list({
      search: productSearch,
      categoryId: '',
      status: 'active',
      page: productPage,
      limit: PAGE_SIZE,
      sortBy: 'name',
      sortOrder: 'asc',
    }),
    enabled: scope === 'PRODUCTS',
    queryFn: ({ signal }) =>
      listProducts(
        {
          search: productSearch,
          categoryId: '',
          status: 'active',
          page: productPage,
          limit: PAGE_SIZE,
          sortBy: 'name',
          sortOrder: 'asc',
        },
        signal,
      ),
  });

  const previewMutation = useMutation({
    mutationFn: previewBulkUpdate,
    onSuccess: (result) => {
      setPreview(result);
      setActiveSignature(previewSignature);
      setExpiredToken(null);
      setConflictMessage(null);
    },
    onError: (error) => {
      notify({
        tone: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'No se pudo generar la vista previa.',
      });
    },
  });

  const applyMutation = useMutation({
    mutationFn: applyBulkUpdate,
    onSuccess: async (result) => {
      await invalidateCommercialQueries(queryClient);
      setPreview(null);
      setActiveSignature(null);
      setConfirmOpen(false);
      setExpiredToken(null);
      notify({
        tone: 'success',
        message: `Se actualizaron ${result.updatedCount} productos.`,
      });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.statusCode === 409) {
        setPreview(null);
        setActiveSignature(null);
        setConfirmOpen(false);
        setConflictMessage(
          'Los datos cambiaron. Generá una nueva vista previa antes de confirmar.',
        );
        return;
      }

      notify({
        tone: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'No se pudo aplicar la actualización.',
      });
    },
  });

  const categories = categoriesQuery.data ?? [];
  const products = productsQuery.data?.data ?? [];
  const meta = productsQuery.data?.meta;
  const canConfirm =
    previewIsCurrent &&
    preview !== null &&
    !previewExpired &&
    preview.changingCount > 0;

  function toggleProduct(publicId: string) {
    const next = productIds.includes(publicId)
      ? productIds.filter((id) => id !== publicId)
      : [...productIds, publicId];
    setValue('productIds', next, { shouldValidate: true });
  }

  async function generatePreview(values: BulkFormValues) {
    const parsedPercentage = parseMoneyInput(values.percentage);

    if (parsedPercentage === null) {
      return;
    }

    await previewMutation.mutateAsync({
      scope: values.scope,
      categoryId: values.scope === 'CATEGORY' ? values.categoryId : undefined,
      productIds: values.scope === 'PRODUCTS' ? values.productIds : undefined,
      operation: values.operation,
      percentage: parsedPercentage,
      reason: values.reason.length > 0 ? values.reason : null,
    });
  }

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <p className={styles.kicker}>Precios</p>
        <h1 className={styles.title}>Actualización de precios</h1>
        <p className={styles.lead}>
          Incrementá o reducí precios de venta de forma masiva. Revisá la vista
          previa antes de confirmar cualquier cambio.
        </p>
      </header>

      <Card>
        <form
          className={styles.form}
          onSubmit={handleSubmit((values) => {
            void generatePreview(values);
          })}
        >
          <div className={styles.grid}>
            <Select
              id="pricing-scope"
              label="Alcance"
              options={SCOPE_OPTIONS}
              error={errors.scope?.message}
              {...register('scope')}
            />
            <Select
              id="pricing-operation"
              label="Operación"
              options={OPERATION_OPTIONS}
              error={errors.operation?.message}
              {...register('operation')}
            />
            <Input
              id="pricing-percentage"
              label="Porcentaje"
              inputMode="decimal"
              error={errors.percentage?.message}
              {...register('percentage')}
            />
            <Input
              id="pricing-reason"
              label="Motivo (opcional)"
              error={errors.reason?.message}
              {...register('reason')}
            />
          </div>

          {scope === 'CATEGORY' ? (
            categoriesQuery.isError ? (
              <ErrorState
                message="No se pudieron cargar las categorías."
                onRetry={() => {
                  void categoriesQuery.refetch();
                }}
              />
            ) : (
              <Select
                id="pricing-category"
                label="Categoría"
                placeholder="Seleccioná una categoría"
                options={categories.map((category) => ({
                  value: category.publicId,
                  label: category.name,
                }))}
                error={errors.categoryId?.message}
                disabled={categoriesQuery.isLoading}
                {...register('categoryId')}
              />
            )
          ) : null}

          {scope === 'PRODUCTS' ? (
            <div className={styles.productPicker}>
              <Input
                id="pricing-product-search"
                label="Buscar productos activos"
                value={productSearch}
                onChange={(event) => {
                  setProductSearch(event.target.value);
                  setProductPage(1);
                }}
              />
              {productsQuery.isLoading ? (
                <div className={styles.loading}>
                  <Spinner />
                  <p>Cargando productos…</p>
                </div>
              ) : null}
              {productsQuery.isError ? (
                <ErrorState
                  message="No se pudieron cargar los productos."
                  onRetry={() => {
                    void productsQuery.refetch();
                  }}
                />
              ) : null}
              {productsQuery.isSuccess && products.length === 0 ? (
                <EmptyState
                  icon={<Percent size={22} aria-hidden="true" />}
                  title="No hay productos disponibles"
                  description="No se encontraron productos activos para esta búsqueda."
                />
              ) : null}
              {products.length > 0 ? (
                <fieldset className={styles.productList}>
                  <legend>Productos seleccionados: {productIds.length}</legend>
                  {products.map((product) => (
                    <label
                      className={styles.productOption}
                      key={product.publicId}
                    >
                      <input
                        type="checkbox"
                        checked={productIds.includes(product.publicId)}
                        onChange={() => toggleProduct(product.publicId)}
                      />
                      <span>
                        {product.name}
                        {product.sku ? ` · ${product.sku}` : ''}
                      </span>
                    </label>
                  ))}
                </fieldset>
              ) : null}
              {errors.productIds?.message ? (
                <p className={styles.warning} role="alert">
                  {errors.productIds.message}
                </p>
              ) : null}
              {meta && meta.totalPages > 1 ? (
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  onPageChange={setProductPage}
                />
              ) : null}
            </div>
          ) : null}

          <Button type="submit" loading={previewMutation.isPending}>
            Generar vista previa
          </Button>
        </form>
      </Card>

      {conflictMessage ? (
        <ErrorState
          message={conflictMessage}
          onRetry={() => setConflictMessage(null)}
        />
      ) : null}

      {previewExpired ? (
        <ErrorState message="La vista previa expiró. Generá una nueva simulación." />
      ) : null}

      {!previewIsCurrent && !previewMutation.isPending ? (
        <EmptyState
          icon={<Percent size={22} aria-hidden="true" />}
          title="Sin resultados"
          description="Generá una vista previa para revisar los nuevos precios antes de confirmar."
        />
      ) : null}

      {previewMutation.isPending ? (
        <div className={styles.loading}>
          <Spinner />
          <p>Generando vista previa…</p>
        </div>
      ) : null}

      {previewIsCurrent && preview ? (
        <>
          <div className={styles.summary}>
            <Card>
              <p className={styles.summaryLabel}>Productos seleccionados</p>
              <p className={styles.summaryValue}>{preview.selectedCount}</p>
            </Card>
            <Card>
              <p className={styles.summaryLabel}>Productos que cambiarán</p>
              <p className={styles.summaryValue}>{preview.changingCount}</p>
            </Card>
            <Card>
              <p className={styles.summaryLabel}>Márgenes negativos</p>
              <p className={styles.summaryValue}>
                {preview.negativeMarginCount}
              </p>
            </Card>
          </div>

          {preview.negativeMarginCount > 0 ? (
            <p className={styles.warning} role="status">
              Algunos productos quedarían con margen negativo. Revisá la tabla
              antes de confirmar.
            </p>
          ) : null}

          <Table caption="Vista previa de actualización de precios">
            <TableHead>
              <TableRow>
                <TableHeaderCell>Producto</TableHeaderCell>
                <TableHeaderCell>Categoría</TableHeaderCell>
                <TableHeaderCell>Costo</TableHeaderCell>
                <TableHeaderCell>Precio actual</TableHeaderCell>
                <TableHeaderCell>Nuevo precio</TableHeaderCell>
                <TableHeaderCell>Margen actual</TableHeaderCell>
                <TableHeaderCell>Nuevo margen</TableHeaderCell>
                <TableHeaderCell>Variación</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {preview.items.map((item) => (
                <TableRow key={item.publicId}>
                  <TableCell>
                    <div className={styles.productCell}>
                      <strong>{item.name}</strong>
                      {item.sku ? (
                        <span className={styles.sku}>{item.sku}</span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>{item.category.name}</TableCell>
                  <TableCell>{formatCurrency(item.costPrice)}</TableCell>
                  <TableCell>{formatCurrency(item.currentSalePrice)}</TableCell>
                  <TableCell>
                    <strong className={styles.newPrice}>
                      {formatCurrency(item.newSalePrice)}
                    </strong>
                  </TableCell>
                  <TableCell>{formatPercent(item.currentMargin)}</TableCell>
                  <TableCell>
                    {item.newMargin < 0 ? (
                      <Badge variant="danger">
                        {formatPercent(item.newMargin)}
                      </Badge>
                    ) : (
                      formatPercent(item.newMargin)
                    )}
                  </TableCell>
                  <TableCell>{formatPercent(item.percentageChange)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className={styles.confirmBar}>
            <Button
              onClick={() => setConfirmOpen(true)}
              disabled={!canConfirm || applyMutation.isPending}
            >
              Confirmar actualización
            </Button>
          </div>
        </>
      ) : null}

      <Modal
        open={confirmOpen}
        title="Confirmar actualización masiva"
        onClose={() => {
          if (!applyMutation.isPending) {
            setConfirmOpen(false);
          }
        }}
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={applyMutation.isPending}
            >
              Cancelar
            </Button>
            <Button
              onClick={() => {
                if (preview) {
                  applyMutation.mutate(preview.previewToken);
                }
              }}
              loading={applyMutation.isPending}
            >
              Confirmar actualización
            </Button>
          </>
        }
      >
        <p>
          Vas a {operation === 'INCREASE' ? 'incrementar' : 'reducir'} los
          precios un <strong>{percentage}%</strong> sobre{' '}
          <strong>{preview?.changingCount ?? 0}</strong> productos.
        </p>
        {preview && preview.negativeMarginCount > 0 ? (
          <p className={styles.warning}>
            {preview.negativeMarginCount} productos quedarían con margen
            negativo.
          </p>
        ) : null}
      </Modal>
    </div>
  );
}
