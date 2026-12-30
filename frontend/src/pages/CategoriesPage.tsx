import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { FolderOpen, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
  type Category,
  type CategoryListParams,
  type CategorySortField,
  type CategorySortOrder,
} from '../api/categories.ts';
import { ApiError } from '../api/types.ts';
import { invalidateDashboardAndHistoryQueries } from '../query/invalidate-commercial.ts';
import { CategoryForm } from '../categories/CategoryForm.tsx';
import { categoryKeys } from '../categories/category-keys.ts';
import type { CategoryFormValues } from '../categories/category-schema.ts';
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
import styles from './categories.module.css';

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;
const CREATE_FORM_ID = 'create-category-form';
const EDIT_FORM_ID = 'edit-category-form';

const SORT_OPTIONS = [
  { value: 'name:asc', label: 'Nombre (A-Z)' },
  { value: 'name:desc', label: 'Nombre (Z-A)' },
  { value: 'createdAt:desc', label: 'Más recientes' },
  { value: 'createdAt:asc', label: 'Más antiguas' },
] as const;

function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

function parseSortBy(value: string | null): CategorySortField {
  return value === 'createdAt' ? 'createdAt' : 'name';
}

function parseSortOrder(value: string | null): CategorySortOrder {
  return value === 'desc' ? 'desc' : 'asc';
}

function readListParams(searchParams: URLSearchParams): CategoryListParams {
  return {
    search: searchParams.get('search')?.trim() ?? '',
    page: parsePage(searchParams.get('page')),
    limit: PAGE_SIZE,
    sortBy: parseSortBy(searchParams.get('sortBy')),
    sortOrder: parseSortOrder(searchParams.get('sortOrder')),
  };
}

function writeListParams(params: CategoryListParams): URLSearchParams {
  const next = new URLSearchParams();

  if (params.search.length > 0) {
    next.set('search', params.search);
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

function formatCreatedAt(value: string): string {
  return new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function toFormValues(category?: Category | null): CategoryFormValues {
  return {
    name: category?.name ?? '',
    description: category?.description ?? '',
  };
}

function toCategoryInput(values: CategoryFormValues) {
  return {
    name: values.name,
    description: values.description.length > 0 ? values.description : null,
  };
}

export function CategoriesPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const listParams = useMemo(
    () => readListParams(searchParams),
    [searchParams],
  );
  const [draftSearch, setDraftSearch] = useState<string | null>(null);
  const [seenUrlSearch, setSeenUrlSearch] = useState(listParams.search);
  const searchInput = draftSearch ?? listParams.search;

  if (listParams.search !== seenUrlSearch) {
    setSeenUrlSearch(listParams.search);
    setDraftSearch(null);
  }
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [createNameError, setCreateNameError] = useState<string | undefined>();
  const [editNameError, setEditNameError] = useState<string | undefined>();
  const [createFormError, setCreateFormError] = useState<string | null>(null);
  const [editFormError, setEditFormError] = useState<string | null>(null);

  const createDefaults = useMemo(() => toFormValues(), []);
  const editDefaults = useMemo(() => toFormValues(editing), [editing]);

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

  const categoriesQuery = useQuery({
    queryKey: categoryKeys.list(listParams),
    queryFn: ({ signal }) => listCategories(listParams, signal),
    placeholderData: keepPreviousData,
  });

  const createMutation = useMutation({
    mutationFn: createCategory,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: categoryKeys.lists() });
      await invalidateDashboardAndHistoryQueries(queryClient);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      publicId,
      input,
    }: {
      publicId: string;
      input: ReturnType<typeof toCategoryInput>;
    }) => updateCategory(publicId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: categoryKeys.lists() });
      await invalidateDashboardAndHistoryQueries(queryClient);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCategory,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: categoryKeys.lists() });
      await invalidateDashboardAndHistoryQueries(queryClient);
    },
  });

  const categories = categoriesQuery.data?.data ?? [];
  const meta = categoriesQuery.data?.meta;
  const hasSearch = listParams.search.length > 0;
  const isInitialLoading = categoriesQuery.isPending && !categoriesQuery.data;
  const showEmpty =
    !isInitialLoading &&
    !categoriesQuery.isError &&
    categories.length === 0 &&
    !hasSearch;
  const showNoResults =
    !isInitialLoading &&
    !categoriesQuery.isError &&
    categories.length === 0 &&
    hasSearch;

  function updateParams(patch: Partial<CategoryListParams>) {
    setSearchParams(writeListParams({ ...listParams, ...patch }));
  }

  function closeCreate() {
    if (createMutation.isPending) {
      return;
    }

    setCreateOpen(false);
    setCreateNameError(undefined);
    setCreateFormError(null);
  }

  function closeEdit() {
    if (updateMutation.isPending) {
      return;
    }

    setEditing(null);
    setEditNameError(undefined);
    setEditFormError(null);
  }

  function closeDelete() {
    if (deleteMutation.isPending) {
      return;
    }

    setDeleting(null);
  }

  async function handleCreate(values: CategoryFormValues) {
    if (createMutation.isPending) {
      return;
    }

    setCreateNameError(undefined);
    setCreateFormError(null);

    try {
      await createMutation.mutateAsync(toCategoryInput(values));
      setCreateOpen(false);
      notify({ tone: 'success', message: 'Categoría creada.' });
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 409) {
        setCreateNameError(error.message);
        return;
      }

      setCreateFormError(
        error instanceof ApiError
          ? error.message
          : 'No se pudo conectar con el servidor',
      );
    }
  }

  async function handleEdit(values: CategoryFormValues) {
    if (!editing || updateMutation.isPending) {
      return;
    }

    setEditNameError(undefined);
    setEditFormError(null);

    try {
      await updateMutation.mutateAsync({
        publicId: editing.publicId,
        input: toCategoryInput(values),
      });
      setEditing(null);
      notify({ tone: 'success', message: 'Categoría actualizada.' });
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 409) {
        setEditNameError(error.message);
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
        categories.length === 1 && listParams.page > 1 && meta !== undefined;

      setDeleting(null);
      notify({ tone: 'success', message: 'Categoría eliminada.' });

      if (shouldGoBack) {
        updateParams({ page: listParams.page - 1 });
      }
    } catch (error) {
      notify({
        tone: 'error',
        message:
          error instanceof ApiError
            ? error.message
            : 'No se pudo eliminar la categoría.',
      });
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.intro}>
          <p className={styles.kicker}>Catálogo</p>
          <h1 className={styles.title}>Categorías</h1>
          <p className={styles.lead}>
            Organizá tu catálogo con categorías propias. Podés buscarlas,
            ordenarlas y editarlas cuando lo necesites.
          </p>
        </div>
        <Button
          icon={<Plus size={18} aria-hidden="true" />}
          onClick={() => setCreateOpen(true)}
        >
          Nueva categoría
        </Button>
      </header>

      <Card>
        <div className={styles.toolbar}>
          <div className={styles.search}>
            <Input
              id="category-search"
              label="Buscar por nombre"
              value={searchInput}
              onChange={(event) => setDraftSearch(event.target.value)}
              placeholder="Ej. Bebidas"
            />
          </div>
          <div className={styles.sort}>
            <Select
              id="category-sort"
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
            {meta.total === 1
              ? '1 categoría'
              : `${meta.total} categorías`}
          </p>
        ) : null}

        {isInitialLoading ? (
          <div className={styles.loading}>
            <Spinner label="Cargando categorías" />
            <p>Cargando categorías…</p>
          </div>
        ) : null}

        {categoriesQuery.isError ? (
          <ErrorState
            message="No se pudieron cargar las categorías."
            onRetry={() => {
              void categoriesQuery.refetch();
            }}
          />
        ) : null}

        {showEmpty ? (
          <EmptyState
            icon={<FolderOpen size={22} aria-hidden="true" />}
            title="Todavía no tenés categorías"
            description="Creá la primera categoría para empezar a organizar tu catálogo."
            action={
              <Button
                icon={<Plus size={18} aria-hidden="true" />}
                onClick={() => setCreateOpen(true)}
              >
                Nueva categoría
              </Button>
            }
          />
        ) : null}

        {showNoResults ? (
          <EmptyState
            icon={<Search size={22} aria-hidden="true" />}
            title="No encontramos categorías"
            description="Probá con otro nombre o limpiá la búsqueda para ver el listado completo."
          />
        ) : null}

        {!isInitialLoading &&
        !categoriesQuery.isError &&
        categories.length > 0 ? (
          <>
            <Table caption="Listado de categorías">
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Nombre</TableHeaderCell>
                  <TableHeaderCell>Descripción</TableHeaderCell>
                  <TableHeaderCell>Fecha de creación</TableHeaderCell>
                  <TableHeaderCell>Acciones</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {categories.map((category) => (
                  <TableRow key={category.publicId}>
                    <TableCell>{category.name}</TableCell>
                    <TableCell>
                      {category.description ?? (
                        <span className={styles.muted}>Sin descripción</span>
                      )}
                    </TableCell>
                    <TableCell>{formatCreatedAt(category.createdAt)}</TableCell>
                    <TableCell>
                      <div className={styles.actions}>
                        <Button
                          variant="ghost"
                          icon={<Pencil size={16} aria-hidden="true" />}
                          aria-label={`Editar ${category.name}`}
                          onClick={() => setEditing(category)}
                        >
                          Editar
                        </Button>
                        <Button
                          variant="ghost"
                          icon={<Trash2 size={16} aria-hidden="true" />}
                          aria-label={`Eliminar ${category.name}`}
                          onClick={() => setDeleting(category)}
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
        title="Nueva categoría"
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
              {createMutation.isPending ? 'Guardando…' : 'Crear categoría'}
            </Button>
          </>
        }
      >
        {createOpen ? (
          <CategoryForm
            formId={CREATE_FORM_ID}
            defaultValues={createDefaults}
            disabled={createMutation.isPending}
            nameError={createNameError}
            formError={createFormError}
            onSubmit={handleCreate}
          />
        ) : null}
      </Modal>

      <Modal
        open={editing !== null}
        title="Editar categoría"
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
        {editing ? (
          <CategoryForm
            key={editing.publicId}
            formId={EDIT_FORM_ID}
            defaultValues={editDefaults}
            disabled={updateMutation.isPending}
            nameError={editNameError}
            formError={editFormError}
            onSubmit={handleEdit}
          />
        ) : null}
      </Modal>

      <Modal
        open={deleting !== null}
        title="Eliminar categoría"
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
          Vas a eliminar la categoría <strong>{deleting?.name}</strong>. Esta
          acción no se puede deshacer.
        </p>
      </Modal>
    </div>
  );
}
