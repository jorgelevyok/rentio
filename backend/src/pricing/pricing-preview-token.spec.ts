import {
  signPreviewToken,
  verifyPreviewToken,
  type PreviewTokenPayload,
} from './pricing-preview-token.js';

const SECRET = 'a'.repeat(32);

const payload: PreviewTokenPayload = {
  v: 1,
  userPublicId: '11111111-1111-4111-8111-111111111111',
  scope: 'ALL_ACTIVE',
  categoryId: null,
  productIds: null,
  operation: 'INCREASE',
  percentage: 10,
  reason: null,
  expiresAt: Date.now() + 60_000,
  items: [
    {
      publicId: '22222222-2222-4222-8222-222222222222',
      costPrice: '10.00',
      salePrice: '20.00',
      updatedAt: '2026-12-30T12:00:00.000Z',
      categoryPublicId: '33333333-3333-4333-8333-333333333333',
      isActive: true,
    },
  ],
};

describe('preview token', () => {
  it('signs and verifies a preview payload', () => {
    const token = signPreviewToken(payload, SECRET);
    expect(verifyPreviewToken(token, SECRET)).toEqual(payload);
  });

  it('rejects a manipulated token', () => {
    const token = signPreviewToken(payload, SECRET);
    expect(verifyPreviewToken(`${token}x`, SECRET)).toBeNull();
  });
});
