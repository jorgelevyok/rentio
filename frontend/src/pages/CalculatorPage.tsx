import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calculator } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { getProduct, listProducts, type Product } from '../api/products.ts';
import { applyCalculatedPrice, calculatePrice } from '../api/pricing.ts';
import { ApiError } from '../api/types.ts';
import { Badge } from '../components/Badge.tsx';
import { Button } from '../components/Button.tsx';
import { Card } from '../components/Card.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import { ErrorState } from '../components/ErrorState.tsx';
import { Input } from '../components/Input.tsx';
import { Modal } from '../components/Modal.tsx';
import { Pagination } from '../components/Pagination.tsx';
import { Spinner } from '../components/Spinner.tsx';
import { useToast } from '../components/useToast.ts';
import { productKeys } from '../products/product-keys.ts';
import { invalidateCommercialQueries } from '../query/invalidate-commercial.ts';
import {
  formatCurrency,
  formatMoneyInput,
  formatPercent,
  parseMoneyInput,
} from '../products/product-money.ts';
import {
  calculatorFormSchema,
  type CalculatorFormValues,
} from '../pricing/calculator-schema.ts';
import { calculateRecommendedPrice } from '../pricing/pricing-calculator.ts';
import styles from './calculator.module.css';

const PAGE_SIZE = 8;

export function CalculatorPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);

  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<CalculatorFormValues>({
    resolver: zodResolver(calculatorFormSchema),
    defaultValues: {
      productId: '',
      costPrice: '',
      desiredMargin: '30',
    },
  });

  const costPrice = useWatch({ control, name: 'costPrice' }) ?? '';
  const desiredMargin = useWatch({ control, name: 'desiredMargin' }) ?? '';
  const parsedCost = parseMoneyInput(costPrice);
  const parsedMargin = parseMoneyInput(desiredMargin);
  const localResult =
    parsedCost !== null && parsedMargin !== null
      ? calculateRecommendedPrice(parsedCost, parsedMargin)
      : null;

  const productsQuery = useQuery({
    queryKey: productKeys.list({
      search,
      categoryId: '',
      status: 'all',
      page,
      limit: PAGE_SIZE,
      sortBy: 'name',
      sortOrder: 'asc',
    }),
    queryFn: ({ signal }) =>
      listProducts(
        {
          search,
          categoryId: '',
          status: 'all',
          page,
          limit: PAGE_SIZE,
          sortBy: 'name',
          sortOrder: 'asc',
        },
        signal,
      ),
  });

  const backendCalculation = useQuery({
    queryKey: [
      'pricing',
      'calculate',
      parsedCost,
      parsedMargin,
      selectedProduct?.publicId ?? '',
    ],
    enabled: localResult !== null,
    queryFn: () =>
      calculatePrice({
        costPrice: parsedCost ?? 0,
        desiredMargin: parsedMargin ?? 0,
        productId: selectedProduct?.publicId,
      }),
  });

  const applyMutation = useMutation({
    mutationFn: applyCalculatedPrice,
    onSuccess: async (result) => {
      await invalidateCommercialQueries(queryClient);
      setConfirmOpen(false);
      setConflictMessage(null);

      if (selectedProduct) {
        const refreshed = await getProduct(selectedProduct.publicId);
        setSelectedProduct(refreshed);
        setValue('costPrice', formatMoneyInput(refreshed.costPrice));
      }

      notify({
        tone: 'success',
        message: result.applied
          ? 'El precio se aplicó al producto.'
          : 'El producto ya tenía el precio recomendado.',
      });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.statusCode === 409) {
        setConflictMessage(
          'Los datos del producto cambiaron. Volvé a calcular antes de aplicar el precio.',
        );
        setConfirmOpen(false);
        return;
      }

      notify({
        tone: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'No se pudo aplicar el precio.',
      });
    },
  });

  const products = productsQuery.data?.data ?? [];
  const meta = productsQuery.data?.meta;
  const result = backendCalculation.data ?? localResult;
  const costMatchesProduct =
    selectedProduct !== null &&
    parsedCost !== null &&
    parsedCost === selectedProduct.costPrice;
  const canApply =
    selectedProduct !== null &&
    result !== null &&
    costMatchesProduct &&
    !backendCalculation.isError;

  const comparison = useMemo(() => {
    if (!result) {
      return null;
    }

    const total = result.costPrice + Math.max(result.unitProfit, 0);
    return {
      costShare: total === 0 ? 0 : (result.costPrice / total) * 100,
      profitShare:
        total === 0 ? 0 : (Math.max(result.unitProfit, 0) / total) * 100,
    };
  }, [result]);

  async function selectProduct(product: Product) {
    const fresh = await getProduct(product.publicId);
    setSelectedProduct(fresh);
    setValue('productId', fresh.publicId);
    setValue('costPrice', formatMoneyInput(fresh.costPrice));
    setConflictMessage(null);
  }

  function clearProduct() {
    setSelectedProduct(null);
    setValue('productId', '');
    setConflictMessage(null);
  }

  async function confirmApply() {
    if (!selectedProduct || parsedMargin === null) {
      return;
    }

    const fresh = await getProduct(selectedProduct.publicId);
    setSelectedProduct(fresh);

    await applyMutation.mutateAsync({
      productId: fresh.publicId,
      desiredMargin: parsedMargin,
      expectedCostPrice: fresh.costPrice,
      expectedSalePrice: fresh.salePrice,
      expectedUpdatedAt: fresh.updatedAt,
    });
  }

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <p className={styles.kicker}>Precios</p>
        <h1 className={styles.title}>Calculadora de precios</h1>
        <p className={styles.lead}>
          Calculá un precio de venta a partir del costo y el margen deseado.
          Podés simular sin producto o aplicar el resultado a un producto
          existente.
        </p>
      </header>

      <div className={styles.layout}>
        <Card>
          <form
            className={styles.form}
            onSubmit={handleSubmit(() => setConfirmOpen(true))}
          >
            <Input
              id="calculator-search"
              label="Buscar producto"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Nombre o SKU"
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
                icon={<Calculator size={22} aria-hidden="true" />}
                title="No hay productos disponibles"
                description="Podés calcular un precio sin seleccionar un producto."
              />
            ) : null}

            {products.length > 0 ? (
              <fieldset className={styles.productList}>
                <legend>Producto opcional</legend>
                <label className={styles.productOption}>
                  <input
                    type="radio"
                    name="calculator-product"
                    checked={selectedProduct === null}
                    onChange={clearProduct}
                  />
                  Sin producto
                </label>
                {products.map((product) => (
                  <label
                    className={styles.productOption}
                    key={product.publicId}
                  >
                    <input
                      type="radio"
                      name="calculator-product"
                      checked={selectedProduct?.publicId === product.publicId}
                      onChange={() => {
                        void selectProduct(product);
                      }}
                    />
                    <span>
                      {product.name}
                      {product.sku ? ` · ${product.sku}` : ''}
                    </span>
                  </label>
                ))}
              </fieldset>
            ) : null}

            {meta && meta.totalPages > 1 ? (
              <Pagination
                page={meta.page}
                totalPages={meta.totalPages}
                onPageChange={setPage}
              />
            ) : null}

            {selectedProduct ? (
              <div className={styles.currentValues}>
                <p>
                  Costo actual:{' '}
                  <strong>{formatCurrency(selectedProduct.costPrice)}</strong>
                </p>
                <p>
                  Precio actual:{' '}
                  <strong>{formatCurrency(selectedProduct.salePrice)}</strong>
                </p>
                <p>
                  Margen actual:{' '}
                  <strong>{formatPercent(selectedProduct.profitMargin)}</strong>
                </p>
              </div>
            ) : null}

            <Input
              id="calculator-cost"
              label="Costo"
              inputMode="decimal"
              error={errors.costPrice?.message}
              {...register('costPrice')}
            />
            <Input
              id="calculator-margin"
              label="Margen deseado (%)"
              inputMode="decimal"
              error={errors.desiredMargin?.message}
              {...register('desiredMargin')}
            />

            {selectedProduct && !costMatchesProduct ? (
              <p className={styles.warning} role="status">
                El costo de la simulación no coincide con el costo real del
                producto. Volvé a usar el costo actual para aplicar el precio.
              </p>
            ) : null}

            {conflictMessage ? (
              <p className={styles.warning} role="alert">
                {conflictMessage}
              </p>
            ) : null}

            <Button
              type="submit"
              disabled={!canApply || applyMutation.isPending}
            >
              Aplicar precio al producto
            </Button>
          </form>
        </Card>

        <div className={styles.results}>
          {backendCalculation.isFetching && !result ? (
            <div className={styles.loading}>
              <Spinner />
              <p>Calculando…</p>
            </div>
          ) : null}

          {!result ? (
            <EmptyState
              icon={<Calculator size={22} aria-hidden="true" />}
              title="Cálculo inválido"
              description="Ingresá un costo mayor a cero y un margen entre 0 y 99,99%."
            />
          ) : (
            <>
              <Card variant="accent" className={styles.recommended}>
                <p className={styles.resultLabel}>Precio recomendado</p>
                <p className={styles.recommendedValue}>
                  {formatCurrency(result.recommendedSalePrice)}
                </p>
                {backendCalculation.isError ? (
                  <p className={styles.warning}>
                    No se pudo confirmar el cálculo con el servidor. Revisá los
                    valores e intentá de nuevo.
                  </p>
                ) : null}
              </Card>
              <div className={styles.metrics}>
                <Card>
                  <p className={styles.resultLabel}>Ganancia unitaria</p>
                  <p className={styles.metricValue}>
                    {formatCurrency(result.unitProfit)}
                  </p>
                </Card>
                <Card>
                  <p className={styles.resultLabel}>Margen efectivo</p>
                  <p className={styles.metricValue}>
                    {formatPercent(result.effectiveMargin)}
                  </p>
                </Card>
                <Card>
                  <p className={styles.resultLabel}>Markup</p>
                  <p className={styles.metricValue}>
                    {formatPercent(result.markup)}
                  </p>
                </Card>
              </div>
              {comparison ? (
                <Card>
                  <p className={styles.resultLabel}>Costo y ganancia</p>
                  <div className={styles.bars} aria-hidden="true">
                    <span
                      className={styles.costBar}
                      style={{ width: `${comparison.costShare}%` }}
                    />
                    <span
                      className={styles.profitBar}
                      style={{ width: `${comparison.profitShare}%` }}
                    />
                  </div>
                  <p className={styles.comparisonText}>
                    Costo {formatCurrency(result.costPrice)} · Ganancia{' '}
                    {formatCurrency(result.unitProfit)}
                  </p>
                  {result.unitProfit < 0 ? (
                    <Badge variant="danger">Margen negativo</Badge>
                  ) : null}
                </Card>
              ) : null}
            </>
          )}
        </div>
      </div>

      <Modal
        open={confirmOpen}
        title="Aplicar precio recomendado"
        onClose={() => setConfirmOpen(false)}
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
                void confirmApply();
              }}
              loading={applyMutation.isPending}
            >
              Confirmar aplicación
            </Button>
          </>
        }
      >
        <p>
          Se actualizará el precio de venta de{' '}
          <strong>{selectedProduct?.name}</strong> a{' '}
          <strong>
            {result ? formatCurrency(result.recommendedSalePrice) : ''}
          </strong>
          .
        </p>
      </Modal>
    </div>
  );
}
