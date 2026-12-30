import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { Package, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { listAllCategories } from '../api/categories.ts';
import {
  createProduct,
  deleteProduct,
  getProduct,
  listProducts,
  updateProduct,
  type Product,
  type ProductListParams,
  type ProductSortField,
  type ProductSortOrder,
  type ProductStatusFilter,
} from '../api/products.ts';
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
import { invalidateCommercialQueries } from '../query/invalidate-commercial.ts';
import { ProductForm } from '../products/ProductForm.tsx';
import { productKeys } from '../products/product-keys.ts';
import {
  formatCurrency,
  formatMoneyInput,
  formatPercent,
  parseMoneyInput,
} from '../products/product-money.ts';
import type { ProductFormValues } from '../products/product-schema.ts';
import styles from './products.module.css';

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;
const CREATE_FORM_ID = 'create-product-form';
const EDIT_FORM_ID = 'edit-product-form';

const SORT_OPTIONS = [
  { value: 'name:asc', label: 'Nombre (A-Z)' },
  { value: 'name:desc', label: 'Nombre (Z-A)' },
  { value: 'costPrice:asc', label: 'Menor costo' },
  { value: 'costPrice:desc', label: 'Mayor costo' },
  { value: 'salePrice:asc', label: 'Menor precio de venta' },
  { value: 'salePrice:desc', label: 'Mayor precio de venta' },
  { value: 'createdAt:desc', label: 'Más recientes' },
  { value: 'createdAt:asc', label: 'Más antiguos' },
] as const;

const STATUS_OPTIONS = [
  { value: 'all', label: 'Todos los estados' },
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
] as const;

function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

function parseSortBy(value: string | null): ProductSortField {
  if (value === 'costPrice' || value === 'salePrice' || value === 'createdAt') {
    return value;
  }

  return 'name';
}

function parseSortOrder(value: string | null): ProductSortOrder {
  return value === 'desc' ? 'desc' : 'asc';
}

function parseStatus(value: string | null): ProductStatusFilter {
  if (value === 'active' || value === 'inactive') {
    return value;
  }

  return 'all';
}

function readListParams(searchParams: URLSearchParams): ProductListParams {
  return {
    search: searchParams.get('search')?.trim() ?? '',
    categoryId: searchParams.get('categoryId')?.trim() ?? '',
    status: parseStatus(searchParams.get('status')),
    page: parsePage(searchParams.get('page')),
    limit: PAGE_SIZE,
    sortBy: parseSortBy(searchParams.get('sortBy')),
    sortOrder: parseSortOrder(searchParams.get('sortOrder')),
  };
}

function writeListParams(params: ProductListParams): URLSearchParams {
  const next = new URLSearchParams();

  if (params.search.length > 0) {
    next.set('search', params.search);
  }

  if (params.categoryId.length > 0) {
    next.set('categoryId', params.categoryId);
  }

  if (params.status !== 'all') {
    next.set('status', params.status);
  }

  if (params.page > 1) {
    next.set('page', String(params.page));
  }

  if (params.sortBy !== 'name') {
    next.set('sortBy', params.sortBy);
  }

  if (params.sortOrder !== 'asc') {
    next.set('sortOrder', params.sortOrder);
  }

  return next;
}

function toFormValues(product?: Product | null): ProductFormValues {
  return {
    name: product?.name ?? '',
    description: product?.description ?? '',
    sku: product?.sku ?? '',
    categoryId: product?.category.publicId ?? '',
    costPrice: product ? formatMoneyInput(product.costPrice) : '',
    salePrice: product ? formatMoneyInput(product.salePrice) : '',
    isActive: product?.isActive === false ? 'false' : 'true',
  };
}

function toProductInput(values: ProductFormValues) {
  const costPrice = parseMoneyInput(values.costPrice);
  const salePrice = parseMoneyInput(values.salePrice);

  if (costPrice === null || salePrice === null) {
    throw new Error('Los valores monetarios son inválidos');
  }

  return {
    name: values.name,
    description: values.description.length > 0 ? values.description : null,
    sku: values.sku.length > 0 ? values.sku : null,
    categoryId: values.categoryId,
    costPrice,
    salePrice,
    isActive: values.isActive === 'true',
  };
}

export function ProductsPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const listParams = useMemo(
    () => readListParams(searchParams),
    [searchParams],
  );
  const editPublicId = searchParams.get('edit')?.trim() ?? '';
  const [draftSearch, setDraftSearch] = useState<string | null>(null);
  const [seenUrlSearch, setSeenUrlSearch] = useState(listParams.search);
  const searchInput = draftSearch ?? listParams.search;

  if (listParams.search !== seenUrlSearch) {
    setSeenUrlSearch(listParams.search);
    setDraftSearch(null);
  }

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [createSkuError, setCreateSkuError] = useState<string | undefined>();
  const [editSkuError, setEditSkuError] = useState<string | undefined>();
  const [createFormError, setCreateFormError] = useState<string | null>(null);
  const [editFormError, setEditFormError] = useState<string | null>(null);

  const createDefaults = useMemo(() => toFormValues(), []);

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

      const next = writeListParams({
        ...listParams,
        search: nextSearch,
        page: 1,
      });

      if (editPublicId.length > 0) {
        next.set('edit', editPublicId);
      }

      setSearchParams(next);
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [draftSearch, editPublicId, listParams, setSearchParams]);

  const categoriesQuery = useQuery({
    queryKey: categoryKeys.options(),
    queryFn: ({ signal }) => listAllCategories(signal),
  });

  const productsQuery = useQuery({
    queryKey: productKeys.list(listParams),
    queryFn: ({ signal }) => listProducts(listParams, signal),
    placeholderData: keepPreviousData,
  });

  const editQuery = useQuery({
    queryKey: productKeys.detail(editPublicId),
    queryFn: ({ signal }) => getProduct(editPublicId, signal),
    enabled: editPublicId.length > 0,
  });

  const editingProduct =
    editing ??
    (editPublicId.length > 0 ? (editQuery.data ?? null) : null);
  const editDefaults = useMemo(
    () => toFormValues(editingProduct),
    [editingProduct],
  );

  const createMutation = useMutation({
    mutationFn: createProduct,
    onSuccess: async () => {
      await invalidateCommercialQueries(queryClient);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      publicId,
      input,
    }: {
      publicId: string;
      input: ReturnType<typeof toProductInput>;
    }) => updateProduct(publicId, input),
    onSuccess: async () => {
      await invalidateCommercialQueries(queryClient);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteProduct,
    onSuccess: async () => {
      await invalidateCommercialQueries(queryClient);
    },
  });

  useEffect(() => {
    if (!editQuery.isError || editPublicId.length === 0) {
      return;
    }

    notify({
      tone: 'error',
      message: 'No se pudo abrir el producto para editar.',
    });
    setSearchParams(writeListParams(listParams));
  }, [editPublicId, editQuery.isError, listParams, notify, setSearchParams]);

  const categories = categoriesQuery.data ?? [];
  const products = productsQuery.data?.data ?? [];
  const meta = productsQuery.data?.meta;
  const hasFilters =
    listParams.search.length > 0 ||
    listParams.categoryId.length > 0 ||
    listParams.status !== 'all';
  const isInitialLoading =
    (productsQuery.isPending && !productsQuery.data) ||
    (categoriesQuery.isPending && !categoriesQuery.data);
  const hasNoCategories =
    !categoriesQuery.isPending &&
    !categoriesQuery.isError &&
    categories.length === 0;
  const showEmpty =
    !isInitialLoading &&
    !productsQuery.isError &&
    products.length === 0 &&
    !hasFilters &&
    !hasNoCategories;
  const showNoResults =
    !isInitialLoading &&
    !productsQuery.isError &&
    products.length === 0 &&
    hasFilters;
  const categoryOptions = [
    { value: '', label: 'Todas las categorías' },
    ...categories.map((category) => ({
      value: category.publicId,
      label: category.name,
    })),
  ];

  function updateParams(patch: Partial<ProductListParams>) {
    const next = writeListParams({ ...listParams, ...patch });

    if (editPublicId.length > 0) {
      next.set('edit', editPublicId);
    }

    setSearchParams(next);
  }

  function openEdit(product: Product) {
    const next = writeListParams(listParams);
    next.set('edit', product.publicId);
    setSearchParams(next);
    setEditing(product);
  }

  function closeCreate() {
    if (createMutation.isPending) {
      return;
    }

    setCreateOpen(false);
    setCreateSkuError(undefined);
    setCreateFormError(null);
  }

  function closeEdit() {
    if (updateMutation.isPending) {
      return;
    }

    setEditing(null);
    setEditSkuError(undefined);
    setEditFormError(null);

    if (editPublicId.length > 0) {
      setSearchParams(writeListParams(listParams));
    }
  }

  function closeDelete() {
    if (deleteMutation.isPending) {
      return;
    }

    setDeleting(null);
  }

  async function handleCreate(values: ProductFormValues) {
    if (createMutation.isPending) {
      return;
    }

    setCreateSkuError(undefined);
    setCreateFormError(null);

    try {
      await createMutation.mutateAsync(toProductInput(values));
      setCreateOpen(false);
      notify({ tone: 'success', message: 'Producto creado.' });
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 409) {
        setCreateSkuError(error.message);
        return;
      }

      setCreateFormError(
        error instanceof ApiError
          ? error.message
          : 'No se pudo conectar con el servidor',
      );
    }
  }

  async function handleEdit(values: ProductFormValues) {
    if (!editingProduct || updateMutation.isPending) {
      return;
    }

    setEditSkuError(undefined);
    setEditFormError(null);

    try {
      await updateMutation.mutateAsync({
        publicId: editingProduct.publicId,
        input: toProductInput(values),
      });
      setEditing(null);
      if (editPublicId.length > 0) {
        setSearchParams(writeListParams(listParams));
      }
      notify({ tone: 'success', message: 'Producto actualizado.' });
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 409) {
        setEditSkuError(error.message);
        return;
      }

      setEditFormError(
        error instanceof ApiError
          ? error.message
          : 'No se pudo conectar con el servidor',
      );
    }
  }

  async function handleDelete() {
    if (!deleting) {
      return;
    }

    try {
      await deleteMutation.mutateAsync(deleting.publicId);
      const shouldGoBack =
        products.length === 1 && listParams.page > 1 && meta !== undefined;

      setDeleting(null);
      notify({ tone: 'success', message: 'Producto eliminado.' });

      if (shouldGoBack) {
        updateParams({ page: listParams.page - 1 });
      }
    } catch (error) {
      notify({
        tone: 'error',
        message:
          error instanceof ApiError
            ? error.message
            : 'No se pudo eliminar el producto.',
      });
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.intro}>
          <p className={styles.kicker}>Catálogo</p>
          <h1 className={styles.title}>Productos</h1>
          <p className={styles.lead}>
            Administrá tu catálogo, costos, precios de venta y márgenes de
            rentabilidad.
          </p>
        </div>
        <Button
          icon={<Plus size={18} aria-hidden="true" />}
          onClick={() => setCreateOpen(true)}
          disabled={hasNoCategories}
        >
          Nuevo producto
        </Button>
      </header>

      <Card>
        <div className={styles.toolbar}>
          <div className={styles.search}>
            <Input
              id="product-search"
              label="Buscar por nombre o SKU"
              value={searchInput}
              onChange={(event) => setDraftSearch(event.target.value)}
              placeholder="Ej. Yerba o YER-01"
            />
          </div>
          <div className={styles.filter}>
            <Select
              id="product-category-filter"
              label="Categoría"
              value={listParams.categoryId}
              options={categoryOptions}
              onChange={(event) =>
                updateParams({ categoryId: event.target.value, page: 1 })
              }
            />
          </div>
          <div className={styles.filter}>
            <Select
              id="product-status-filter"
              label="Estado"
              value={listParams.status}
              options={STATUS_OPTIONS}
              onChange={(event) =>
                updateParams({
                  status: parseStatus(event.target.value),
                  page: 1,
                })
              }
            />
          </div>
          <div className={styles.sort}>
            <Select
              id="product-sort"
              label="Ordenar por"
              value={`${listParams.sortBy}:${listParams.sortOrder}`}
              options={SORT_OPTIONS}
              onChange={(event) => {
                const [sortBy, sortOrder] = event.target.value.split(':');
                updateParams({
                  sortBy: parseSortBy(sortBy ?? null),
                  sortOrder: parseSortOrder(sortOrder ?? null),
                  page: 1,
                });
              }}
            />
          </div>
        </div>

        {meta ? (
          <p className={styles.total}>
            {meta.total === 1 ? '1 producto' : `${meta.total} productos`}
          </p>
        ) : null}

        {isInitialLoading ? (
          <div className={styles.loading}>
            <Spinner label="Cargando productos" />
            <p>Cargando productos…</p>
          </div>
        ) : null}

        {productsQuery.isError || categoriesQuery.isError ? (
          <ErrorState
            message="No se pudieron cargar los productos."
            onRetry={() => {
              void productsQuery.refetch();
              void categoriesQuery.refetch();
            }}
          />
        ) : null}

        {hasNoCategories && !productsQuery.isError ? (
          <EmptyState
            icon={<Package size={22} aria-hidden="true" />}
            title="Todavía no tenés categorías"
            description="Creá al menos una categoría antes de cargar productos."
            action={
              <Link className={styles.categoryLink} to="/categories">
                Ir a categorías
              </Link>
            }
          />
        ) : null}

        {showEmpty ? (
          <EmptyState
            icon={<Package size={22} aria-hidden="true" />}
            title="Todavía no tenés productos"
            description="Creá el primer producto para empezar a medir la rentabilidad de tu catálogo."
            action={
              <Button
                icon={<Plus size={18} aria-hidden="true" />}
                onClick={() => setCreateOpen(true)}
              >
                Nuevo producto
              </Button>
            }
          />
        ) : null}

        {showNoResults ? (
          <EmptyState
            icon={<Search size={22} aria-hidden="true" />}
            title="No encontramos productos"
            description="Probá con otra búsqueda o limpiá los filtros para ver el listado completo."
          />
        ) : null}

        {!isInitialLoading && !productsQuery.isError && products.length > 0 ? (
          <>
            <Table caption="Listado de productos">
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Producto</TableHeaderCell>
                  <TableHeaderCell>Categoría</TableHeaderCell>
                  <TableHeaderCell>Costo</TableHeaderCell>
                  <TableHeaderCell>Precio de venta</TableHeaderCell>
                  <TableHeaderCell>Margen</TableHeaderCell>
                  <TableHeaderCell>Estado</TableHeaderCell>
                  <TableHeaderCell>Acciones</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {products.map((product) => (
                  <TableRow key={product.publicId}>
                    <TableCell>
                      <div className={styles.productCell}>
                        <span>{product.name}</span>
                        {product.sku ? (
                          <span className={styles.sku}>SKU {product.sku}</span>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>{product.category.name}</TableCell>
                    <TableCell>{formatCurrency(product.costPrice)}</TableCell>
                    <TableCell>{formatCurrency(product.salePrice)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          product.profitMargin < 0 ? 'danger' : 'success'
                        }
                      >
                        {product.profitMargin < 0
                          ? `Pérdida ${formatPercent(product.profitMargin)}`
                          : formatPercent(product.profitMargin)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={product.isActive ? 'success' : 'neutral'}>
                        {product.isActive ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className={styles.actions}>
                        <Button
                          variant="ghost"
                          icon={<Pencil size={16} aria-hidden="true" />}
                          aria-label={`Editar ${product.name}`}
                          onClick={() => openEdit(product)}
                        >
                          Editar
                        </Button>
                        <Button
                          variant="ghost"
                          icon={<Trash2 size={16} aria-hidden="true" />}
                          aria-label={`Eliminar ${product.name}`}
                          onClick={() => setDeleting(product)}
                        >
                          Eliminar
                        </Button>
                      </div>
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

      <Modal
        open={createOpen}
        title="Nuevo producto"
        size="wide"
        onClose={closeCreate}
        actions={
          <>
            <Button
              variant="outline"
              onClick={closeCreate}
              disabled={createMutation.isPending}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form={CREATE_FORM_ID}
              loading={createMutation.isPending}
            >
              {createMutation.isPending ? 'Guardando…' : 'Crear producto'}
            </Button>
          </>
        }
      >
        {createOpen ? (
          <ProductForm
            formId={CREATE_FORM_ID}
            defaultValues={createDefaults}
            categories={categories}
            disabled={createMutation.isPending}
            skuError={createSkuError}
            formError={createFormError}
            onSubmit={handleCreate}
          />
        ) : null}
      </Modal>

      <Modal
        open={editingProduct !== null}
        title="Editar producto"
        size="wide"
        onClose={closeEdit}
        actions={
          <>
            <Button
              variant="outline"
              onClick={closeEdit}
              disabled={updateMutation.isPending}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form={EDIT_FORM_ID}
              loading={updateMutation.isPending}
            >
              {updateMutation.isPending ? 'Guardando…' : 'Guardar cambios'}
            </Button>
          </>
        }
      >
        {editingProduct ? (
          <ProductForm
            key={editingProduct.publicId}
            formId={EDIT_FORM_ID}
            defaultValues={editDefaults}
            categories={categories}
            disabled={updateMutation.isPending}
            skuError={editSkuError}
            formError={editFormError}
            onSubmit={handleEdit}
          />
        ) : null}
      </Modal>

      <Modal
        open={deleting !== null}
        title="Eliminar producto"
        onClose={closeDelete}
        actions={
          <>
            <Button
              variant="outline"
              onClick={closeDelete}
              disabled={deleteMutation.isPending}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              loading={deleteMutation.isPending}
              onClick={() => {
                void handleDelete();
              }}
            >
              {deleteMutation.isPending ? 'Eliminando…' : 'Eliminar'}
            </Button>
          </>
        }
      >
        <p>
          Vas a eliminar el producto <strong>{deleting?.name}</strong>. Dejará
          de aparecer en el catálogo.
        </p>
      </Modal>
    </div>
  );
}
