import { apiRequest } from './client.ts';
import { ApiError } from './types.ts';

export type ProductSortField = 'name' | 'costPrice' | 'salePrice' | 'createdAt';
export type ProductSortOrder = 'asc' | 'desc';
export type ProductStatusFilter = 'all' | 'active' | 'inactive';

export interface ProductCategory {
  publicId: string;
  name: string;
}

export interface Product {
  publicId: string;
  name: string;
  description: string | null;
  sku: string | null;
  category: ProductCategory;
  costPrice: number;
  salePrice: number;
  unitProfit: number;
  profitMargin: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductListParams {
  search: string;
  categoryId: string;
  status: ProductStatusFilter;
  page: number;
  limit: number;
  sortBy: ProductSortField;
  sortOrder: ProductSortOrder;
}

export interface PaginatedProducts {
  data: Product[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ProductInput {
  name: string;
  description: string | null;
  sku: string | null;
  categoryId: string;
  costPrice: number;
  salePrice: number;
  isActive: boolean;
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

export async function listProducts(
  params: ProductListParams,
  signal?: AbortSignal,
): Promise<PaginatedProducts> {
  const query = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit),
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
  });

  if (params.search.length > 0) {
    query.set('search', params.search);
  }

  if (params.categoryId.length > 0) {
    query.set('categoryId', params.categoryId);
  }

  if (params.status === 'active') {
    query.set('isActive', 'true');
  }

  if (params.status === 'inactive') {
    query.set('isActive', 'false');
  }

  const body = await apiRequest<PaginatedProducts>(
    `/products?${query.toString()}`,
    { signal },
  );

  return requireBody(body, 'No se pudieron cargar los productos');
}

export async function getProduct(
  publicId: string,
  signal?: AbortSignal,
): Promise<Product> {
  const body = await apiRequest<Product>(`/products/${publicId}`, { signal });
  return requireBody(body, 'No se pudo cargar el producto');
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const body = await apiRequest<Product>('/products', {
    method: 'POST',
    body: JSON.stringify(input),
  });

  return requireBody(body, 'No se pudo crear el producto');
}

export async function updateProduct(
  publicId: string,
  input: ProductInput,
): Promise<Product> {
  const body = await apiRequest<Product>(`/products/${publicId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

  return requireBody(body, 'No se pudo actualizar el producto');
}

export async function deleteProduct(publicId: string): Promise<void> {
  await apiRequest<undefined>(`/products/${publicId}`, {
    method: 'DELETE',
  });
}
