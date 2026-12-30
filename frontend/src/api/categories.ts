import { apiRequest } from './client.ts';
import { ApiError } from './types.ts';

export type CategorySortField = 'name' | 'createdAt';
export type CategorySortOrder = 'asc' | 'desc';

export interface Category {
  publicId: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryListParams {
  search: string;
  page: number;
  limit: number;
  sortBy: CategorySortField;
  sortOrder: CategorySortOrder;
}

export interface PaginatedCategories {
  data: Category[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CategoryInput {
  name: string;
  description: string | null;
}

function requireBody<T>(body: T | undefined, message: string): T {
  if (body === undefined) {
    throw new ApiError({
      statusCode: 500,
      message,
      error: 'Internal Server Error',
    });
  }

  return body;
}

export async function listCategories(
  params: CategoryListParams,
  signal?: AbortSignal,
): Promise<PaginatedCategories> {
  const query = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit),
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
  });

  if (params.search.length > 0) {
    query.set('search', params.search);
  }

  const body = await apiRequest<PaginatedCategories>(
    `/categories?${query.toString()}`,
    { signal },
  );

  return requireBody(body, 'No se pudieron cargar las categorías');
}

export async function createCategory(input: CategoryInput): Promise<Category> {
  const body = await apiRequest<Category>('/categories', {
    method: 'POST',
    body: JSON.stringify(input),
  });

  return requireBody(body, 'No se pudo crear la categoría');
}

export async function updateCategory(
  publicId: string,
  input: CategoryInput,
): Promise<Category> {
  const body = await apiRequest<Category>(`/categories/${publicId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

  return requireBody(body, 'No se pudo actualizar la categoría');
}

export async function deleteCategory(publicId: string): Promise<void> {
  await apiRequest<undefined>(`/categories/${publicId}`, {
    method: 'DELETE',
  });
}

export async function listAllCategories(
  signal?: AbortSignal,
): Promise<Category[]> {
  const firstPage = await listCategories(
    {
      search: '',
      page: 1,
      limit: 100,
      sortBy: 'name',
      sortOrder: 'asc',
    },
    signal,
  );

  if (firstPage.meta.totalPages <= 1) {
    return firstPage.data;
  }

  const remaining: Category[] = [...firstPage.data];

  for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
    const nextPage = await listCategories(
      {
        search: '',
        page,
        limit: 100,
        sortBy: 'name',
        sortOrder: 'asc',
      },
      signal,
    );
    remaining.push(...nextPage.data);
  }

  return remaining;
}
