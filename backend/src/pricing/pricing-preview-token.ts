import { createHmac, timingSafeEqual } from 'node:crypto';

export const PREVIEW_TTL_MS = 15 * 60 * 1000;

export interface PreviewTokenItem {
  publicId: string;
  costPrice: string;
  salePrice: string;
  updatedAt: string;
  categoryPublicId: string;
  isActive: boolean;
}

export interface PreviewTokenPayload {
  v: 1;
  userPublicId: string;
  scope: 'ALL_ACTIVE' | 'CATEGORY' | 'PRODUCTS';
  categoryId: string | null;
  productIds: string[] | null;
  operation: 'INCREASE' | 'DECREASE';
  percentage: number;
  reason: string | null;
  expiresAt: number;
  items: PreviewTokenItem[];
}

export function signPreviewToken(
  payload: PreviewTokenPayload,
  secret: string,
): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );
  const signature = createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifyPreviewToken(
  token: string,
  secret: string,
): PreviewTokenPayload | null {
  const separator = token.lastIndexOf('.');

  if (separator <= 0 || separator === token.length - 1) {
    return null;
  }

  const encoded = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  const expected = createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  if (
    signatureBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    );
    return isPreviewTokenPayload(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function isPreviewTokenPayload(value: unknown): value is PreviewTokenPayload {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const payload = value as Record<string, unknown>;

  return (
    payload.v === 1 &&
    typeof payload.userPublicId === 'string' &&
    (payload.scope === 'ALL_ACTIVE' ||
      payload.scope === 'CATEGORY' ||
      payload.scope === 'PRODUCTS') &&
    (payload.categoryId === null || typeof payload.categoryId === 'string') &&
    (payload.productIds === null ||
      (Array.isArray(payload.productIds) &&
        payload.productIds.every((item) => typeof item === 'string'))) &&
    (payload.operation === 'INCREASE' || payload.operation === 'DECREASE') &&
    typeof payload.percentage === 'number' &&
    (payload.reason === null || typeof payload.reason === 'string') &&
    typeof payload.expiresAt === 'number' &&
    Array.isArray(payload.items) &&
    payload.items.every(isPreviewTokenItem)
  );
}

function isPreviewTokenItem(value: unknown): value is PreviewTokenItem {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const item = value as Record<string, unknown>;

  return (
    typeof item.publicId === 'string' &&
    typeof item.costPrice === 'string' &&
    typeof item.salePrice === 'string' &&
    typeof item.updatedAt === 'string' &&
    typeof item.categoryPublicId === 'string' &&
    typeof item.isActive === 'boolean'
  );
}
