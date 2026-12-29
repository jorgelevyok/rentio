import { ApiError, type ApiErrorBody } from './types.ts';

const API_URL = import.meta.env.VITE_API_URL;
const CSRF_HEADER = 'X-Rentio-CSRF';
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const body = value as Record<string, unknown>;
  const message = body.message;

  return (
    typeof body.statusCode === 'number' &&
    typeof body.error === 'string' &&
    (typeof message === 'string' ||
      (Array.isArray(message) &&
        message.every((item) => typeof item === 'string')))
  );
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return undefined;
  }

  const text = await response.text();

  if (text.length === 0) {
    return undefined;
  }

  const contentType = response.headers.get('content-type') ?? '';

  if (contentType.includes('application/json')) {
    return JSON.parse(text) as unknown;
  }

  return text;
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T | undefined> {
  const headers = new Headers(init.headers);

  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const method = (init.method ?? 'GET').toUpperCase();

  if (MUTATING_METHODS.has(method) && !headers.has(CSRF_HEADER)) {
    headers.set(CSRF_HEADER, '1');
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  const body = await parseBody(response);

  if (!response.ok) {
    if (isApiErrorBody(body)) {
      throw new ApiError(body);
    }

    throw new ApiError({
      statusCode: response.status,
      message: response.statusText || 'Request failed',
      error: 'HTTP Error',
    });
  }

  return body as T | undefined;
}
