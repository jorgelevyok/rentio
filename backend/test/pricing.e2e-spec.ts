import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { AUTH_COOKIE_NAME } from './../src/auth/auth-cookie.js';
import {
  signPreviewToken,
  verifyPreviewToken,
} from './../src/pricing/pricing-preview-token.js';

const CSRF_HEADER = 'x-rentio-csrf';

function uniqueEmail(prefix: string): string {
  return `${prefix}.${Date.now()}.${Math.random().toString(16).slice(2)}@rentio.test`;
}

function cookieHeader(response: request.Response): string {
  const raw = response.headers['set-cookie'];
  const cookies = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return (
    cookies.find((cookie) => cookie.startsWith(`${AUTH_COOKIE_NAME}=`)) ?? ''
  );
}

describe('Pricing (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let jwtSecret: string;
  let ownerCookie: string;
  let strangerCookie: string;
  const createdEmails: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    dataSource = app.get(DataSource);
    jwtSecret = app.get(ConfigService).getOrThrow<string>('JWT_SECRET');

    if (!dataSource.isInitialized) {
      await dataSource.initialize();
    }

    ownerCookie = await registerUser('pricing-owner');
    strangerCookie = await registerUser('pricing-stranger');
  });

  afterAll(async () => {
    await dropHistoryFailureTrigger();

    if (createdEmails.length > 0) {
      await dataSource.query(
        `DELETE FROM price_history WHERE user_id IN (
          SELECT id FROM users WHERE email = ANY($1::varchar[])
        )`,
        [createdEmails],
      );
      await dataSource.query(
        `DELETE FROM products WHERE user_id IN (
          SELECT id FROM users WHERE email = ANY($1::varchar[])
        )`,
        [createdEmails],
      );
      await dataSource.query(
        `DELETE FROM users WHERE email = ANY($1::varchar[])`,
        [createdEmails],
      );
    }

    await app.close();
  });

  async function registerUser(prefix: string): Promise<string> {
    const email = uniqueEmail(prefix);
    createdEmails.push(email);

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set(CSRF_HEADER, '1')
      .send({
        name: 'Usuario Pricing',
        email,
        password: 'password1',
      })
      .expect(201);

    return cookieHeader(response).split(';')[0];
  }

  async function createCategory(cookie: string, name: string): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/api/v1/categories')
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .send({ name })
      .expect(201);

    return response.body.publicId as string;
  }

  function createProduct(
    cookie: string,
    categoryId: string,
    payload: Record<string, unknown> = {},
  ) {
    return request(app.getHttpServer())
      .post('/api/v1/products')
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .send({
        name: 'Yerba mate',
        categoryId,
        costPrice: 80,
        salePrice: 100,
        ...payload,
      });
  }

  async function historyCount(productPublicId: string): Promise<number> {
    const rows = await dataSource.query(
      `SELECT COUNT(*)::int AS total
       FROM price_history history
       INNER JOIN products product ON product.id = history.product_id
       WHERE product.public_id = $1`,
      [productPublicId],
    );
    return rows[0].total as number;
  }

  async function dropHistoryFailureTrigger(): Promise<void> {
    await dataSource.query(
      `DROP TRIGGER IF EXISTS rentio_fail_price_history ON price_history`,
    );
    await dataSource.query(
      `DROP FUNCTION IF EXISTS rentio_fail_price_history()`,
    );
  }

  it('rejects unauthenticated pricing requests', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/pricing/calculate')
      .set(CSRF_HEADER, '1')
      .send({ costPrice: 80, desiredMargin: 20 })
      .expect(401);
  });

  it('calculates a recommended price without persisting changes', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/pricing/calculate')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ costPrice: 80, desiredMargin: 20 })
      .expect(201);

    expect(response.body).toEqual({
      costPrice: 80,
      desiredMargin: 20,
      recommendedSalePrice: 100,
      unitProfit: 20,
      effectiveMargin: 20,
      markup: 25,
    });
  });

  it('rejects invalid calculator payloads', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/pricing/calculate')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ costPrice: 0, desiredMargin: 20 })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/pricing/calculate')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ costPrice: 80, desiredMargin: 100 })
      .expect(400);
  });

  it('applies a calculated price and records calculator history', async () => {
    const categoryId = await createCategory(ownerCookie, 'Calc apply');
    const created = await createProduct(ownerCookie, categoryId, {
      name: 'Aplicar calculadora',
      costPrice: 80,
      salePrice: 90,
    }).expect(201);

    const applied = await request(app.getHttpServer())
      .post('/api/v1/pricing/apply')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        productId: created.body.publicId,
        desiredMargin: 20,
        expectedCostPrice: 80,
        expectedSalePrice: 90,
        expectedUpdatedAt: created.body.updatedAt,
        reason: 'Ajuste por margen',
      })
      .expect(201);

    expect(applied.body.applied).toBe(true);
    expect(applied.body.product.salePrice).toBe(100);
    expect(await historyCount(created.body.publicId)).toBe(1);

    const history = await dataSource.query(
      `SELECT change_type, previous_sale_price, new_sale_price, batch_id
       FROM price_history history
       INNER JOIN products product ON product.id = history.product_id
       WHERE product.public_id = $1`,
      [created.body.publicId],
    );
    expect(history[0].change_type).toBe('CALCULATOR');
    expect(Number(history[0].previous_sale_price)).toBe(90);
    expect(Number(history[0].new_sale_price)).toBe(100);
    expect(history[0].batch_id).toBeNull();
  });

  it('does not apply a calculated price to another user product', async () => {
    const categoryId = await createCategory(ownerCookie, 'Calc privada');
    const created = await createProduct(ownerCookie, categoryId, {
      name: 'Privado calc',
    }).expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/pricing/apply')
      .set(CSRF_HEADER, '1')
      .set('Cookie', strangerCookie)
      .send({
        productId: created.body.publicId,
        desiredMargin: 20,
        expectedCostPrice: 80,
        expectedSalePrice: 100,
        expectedUpdatedAt: created.body.updatedAt,
      })
      .expect(404);
  });

  it('rejects applying a calculated price over stale product data', async () => {
    const categoryId = await createCategory(ownerCookie, 'Calc stale');
    const created = await createProduct(ownerCookie, categoryId, {
      name: 'Stale calc',
      costPrice: 80,
      salePrice: 90,
    }).expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ salePrice: 95 })
      .expect(200);

    const conflict = await request(app.getHttpServer())
      .post('/api/v1/pricing/apply')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        productId: created.body.publicId,
        desiredMargin: 20,
        expectedCostPrice: 80,
        expectedSalePrice: 90,
        expectedUpdatedAt: created.body.updatedAt,
      })
      .expect(409);

    expect(conflict.body.message).toContain('nuevo cálculo');
  });

  it('does not apply a calculated price after the product cost changes', async () => {
    const categoryId = await createCategory(ownerCookie, 'Calc stale cost');
    const created = await createProduct(ownerCookie, categoryId, {
      name: 'Stale cost calc',
      costPrice: 1000,
      salePrice: 1500,
    }).expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ costPrice: 2000 })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/pricing/apply')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        productId: created.body.publicId,
        desiredMargin: 30,
        expectedCostPrice: 1000,
        expectedSalePrice: 1500,
        expectedUpdatedAt: created.body.updatedAt,
      })
      .expect(409);

    const stored = await dataSource.query(
      `SELECT cost_price, sale_price FROM products WHERE public_id = $1`,
      [created.body.publicId],
    );
    expect(Number(stored[0].cost_price)).toBe(2000);
    expect(Number(stored[0].sale_price)).toBe(1500);

    const history = await dataSource.query(
      `SELECT change_type FROM price_history history
       INNER JOIN products product ON product.id = history.product_id
       WHERE product.public_id = $1`,
      [created.body.publicId],
    );
    expect(history).toHaveLength(1);
    expect(history[0].change_type).toBe('MANUAL');
  });

  it('records manual history only when monetary values change', async () => {
    const categoryId = await createCategory(ownerCookie, 'Manual history');
    const created = await createProduct(ownerCookie, categoryId, {
      name: 'Manual',
      costPrice: 10,
      salePrice: 20,
    }).expect(201);

    expect(await historyCount(created.body.publicId)).toBe(0);

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ name: 'Manual editado' })
      .expect(200);

    expect(await historyCount(created.body.publicId)).toBe(0);

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ costPrice: 12, salePrice: 24 })
      .expect(200);

    expect(await historyCount(created.body.publicId)).toBe(1);

    const history = await dataSource.query(
      `SELECT change_type FROM price_history history
       INNER JOIN products product ON product.id = history.product_id
       WHERE product.public_id = $1`,
      [created.body.publicId],
    );
    expect(history[0].change_type).toBe('MANUAL');
  });

  it('keeps history after a logical product deletion', async () => {
    const categoryId = await createCategory(ownerCookie, 'History keep');
    const created = await createProduct(ownerCookie, categoryId, {
      name: 'Historial persistente',
      costPrice: 10,
      salePrice: 20,
    }).expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ salePrice: 22 })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .expect(204);

    expect(await historyCount(created.body.publicId)).toBe(1);
  });

  it('rolls back a product update when history insertion fails', async () => {
    const categoryId = await createCategory(ownerCookie, 'Rollback');
    const created = await createProduct(ownerCookie, categoryId, {
      name: 'Rollback producto',
      costPrice: 10,
      salePrice: 20,
    }).expect(201);

    await dataSource.query(`
      CREATE OR REPLACE FUNCTION rentio_fail_price_history()
      RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'forced history failure';
      END;
      $$ LANGUAGE plpgsql;
    `);
    await dataSource.query(`
      CREATE TRIGGER rentio_fail_price_history
      BEFORE INSERT ON price_history
      FOR EACH ROW
      EXECUTE PROCEDURE rentio_fail_price_history();
    `);

    try {
      await request(app.getHttpServer())
        .patch(`/api/v1/products/${created.body.publicId}`)
        .set(CSRF_HEADER, '1')
        .set('Cookie', ownerCookie)
        .send({ salePrice: 30 })
        .expect(500);

      const stored = await dataSource.query(
        `SELECT sale_price FROM products WHERE public_id = $1`,
        [created.body.publicId],
      );
      expect(Number(stored[0].sale_price)).toBe(20);
      expect(await historyCount(created.body.publicId)).toBe(0);
    } finally {
      await dropHistoryFailureTrigger();
    }
  });

  it('previews and applies a bulk increase without trusting client prices', async () => {
    const categoryId = await createCategory(ownerCookie, 'Bulk aumento');
    const first = await createProduct(ownerCookie, categoryId, {
      name: 'Bulk A',
      costPrice: 50,
      salePrice: 100,
    }).expect(201);
    const second = await createProduct(ownerCookie, categoryId, {
      name: 'Bulk B',
      costPrice: 40,
      salePrice: 80,
    }).expect(201);

    const preview = await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/preview')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        scope: 'PRODUCTS',
        productIds: [first.body.publicId, second.body.publicId],
        operation: 'INCREASE',
        percentage: 10,
        reason: 'Ajuste general',
      })
      .expect(201);

    expect(preview.body.selectedCount).toBe(2);
    expect(preview.body.changingCount).toBe(2);
    expect(preview.body.items).toHaveLength(2);
    expect(preview.body.previewToken).toEqual(expect.any(String));

    const storedBefore = await dataSource.query(
      `SELECT sale_price FROM products WHERE public_id = $1`,
      [first.body.publicId],
    );
    expect(Number(storedBefore[0].sale_price)).toBe(100);
    expect(await historyCount(first.body.publicId)).toBe(0);

    const applied = await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/apply')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ previewToken: preview.body.previewToken })
      .expect(201);

    expect(applied.body.updatedCount).toBe(2);
    expect(applied.body.unchangedCount).toBe(0);
    expect(applied.body.batchId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );

    const history = await dataSource.query(
      `SELECT DISTINCT batch_id, change_type
       FROM price_history history
       INNER JOIN products product ON product.id = history.product_id
       WHERE product.public_id = ANY($1::uuid[])`,
      [[first.body.publicId, second.body.publicId]],
    );
    expect(history).toHaveLength(1);
    expect(history[0].change_type).toBe('BULK_UPDATE');
    expect(history[0].batch_id).toBe(applied.body.batchId);

    const duplicate = await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/apply')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ previewToken: preview.body.previewToken })
      .expect(409);

    expect(duplicate.body.message).toContain('nueva simulación');
  });

  it('previews a bulk decrease and warns about negative margins', async () => {
    const categoryId = await createCategory(ownerCookie, 'Bulk baja');
    const created = await createProduct(ownerCookie, categoryId, {
      name: 'Bulk pérdida',
      costPrice: 90,
      salePrice: 100,
    }).expect(201);

    const preview = await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/preview')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        scope: 'PRODUCTS',
        productIds: [created.body.publicId],
        operation: 'DECREASE',
        percentage: 20,
      })
      .expect(201);

    expect(preview.body.items[0].newSalePrice).toBe(80);
    expect(preview.body.negativeMarginCount).toBe(1);
    expect(preview.body.items[0].newMargin).toBeLessThan(0);
  });

  it('selects products by category and by all active products', async () => {
    const drinks = await createCategory(ownerCookie, 'Bulk bebidas');
    const snacks = await createCategory(ownerCookie, 'Bulk snacks');
    await createProduct(ownerCookie, drinks, {
      name: 'Agua bulk',
      salePrice: 50,
    }).expect(201);
    await createProduct(ownerCookie, snacks, {
      name: 'Snack bulk',
      salePrice: 70,
    }).expect(201);
    await createProduct(ownerCookie, drinks, {
      name: 'Inactivo bulk',
      salePrice: 40,
      isActive: false,
    }).expect(201);

    const byCategory = await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/preview')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        scope: 'CATEGORY',
        categoryId: drinks,
        operation: 'INCREASE',
        percentage: 5,
      })
      .expect(201);

    expect(
      byCategory.body.items.every(
        (item: { name: string }) => item.name !== 'Inactivo bulk',
      ),
    ).toBe(true);
    expect(
      byCategory.body.items.some(
        (item: { name: string }) => item.name === 'Agua bulk',
      ),
    ).toBe(true);

    const allActive = await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/preview')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        scope: 'ALL_ACTIVE',
        operation: 'INCREASE',
        percentage: 5,
      })
      .expect(201);

    expect(allActive.body.selectedCount).toBeGreaterThanOrEqual(2);
    expect(
      allActive.body.items.every(
        (item: { name: string }) => item.name !== 'Inactivo bulk',
      ),
    ).toBe(true);
  });

  it('excludes deleted products and isolates users in bulk updates', async () => {
    const ownerCategory = await createCategory(ownerCookie, 'Bulk isolate');
    const strangerCategory = await createCategory(strangerCookie, 'Bulk ajena');
    const owned = await createProduct(ownerCookie, ownerCategory, {
      name: 'Owned bulk',
    }).expect(201);
    const deleted = await createProduct(ownerCookie, ownerCategory, {
      name: 'Deleted bulk',
    }).expect(201);
    const foreign = await createProduct(strangerCookie, strangerCategory, {
      name: 'Foreign bulk',
    }).expect(201);

    await request(app.getHttpServer())
      .delete(`/api/v1/products/${deleted.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .expect(204);

    await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/preview')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        scope: 'PRODUCTS',
        productIds: [deleted.body.publicId],
        operation: 'INCREASE',
        percentage: 10,
      })
      .expect(404);

    await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/preview')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        scope: 'PRODUCTS',
        productIds: [foreign.body.publicId],
        operation: 'INCREASE',
        percentage: 10,
      })
      .expect(404);

    await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/preview')
      .set(CSRF_HEADER, '1')
      .set('Cookie', strangerCookie)
      .send({
        scope: 'CATEGORY',
        categoryId: ownerCategory,
        operation: 'INCREASE',
        percentage: 10,
      })
      .expect(404);

    const preview = await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/preview')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        scope: 'PRODUCTS',
        productIds: [owned.body.publicId],
        operation: 'INCREASE',
        percentage: 10,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/apply')
      .set(CSRF_HEADER, '1')
      .set('Cookie', strangerCookie)
      .send({ previewToken: preview.body.previewToken })
      .expect(404);
  });

  it('rejects stale, expired and manipulated preview tokens', async () => {
    const categoryId = await createCategory(ownerCookie, 'Bulk tokens');
    const created = await createProduct(ownerCookie, categoryId, {
      name: 'Token producto',
      salePrice: 100,
    }).expect(201);

    const preview = await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/preview')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        scope: 'PRODUCTS',
        productIds: [created.body.publicId],
        operation: 'INCREASE',
        percentage: 10,
      })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ salePrice: 105 })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/apply')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ previewToken: preview.body.previewToken })
      .expect(409);

    const fresh = await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/preview')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        scope: 'PRODUCTS',
        productIds: [created.body.publicId],
        operation: 'INCREASE',
        percentage: 10,
      })
      .expect(201);

    const payload = verifyPreviewToken(fresh.body.previewToken, jwtSecret);
    expect(payload).not.toBeNull();

    if (!payload) {
      throw new Error('Preview token could not be verified');
    }

    const expiredToken = signPreviewToken(
      { ...payload, expiresAt: Date.now() - 1000 },
      jwtSecret,
    );

    await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/apply')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ previewToken: expiredToken })
      .expect(409);

    await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/apply')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ previewToken: `${fresh.body.previewToken}tampered` })
      .expect(400);
  });

  it('applies a preview only once under concurrent requests', async () => {
    const categoryId = await createCategory(ownerCookie, 'Bulk concurrent');
    const created = await createProduct(ownerCookie, categoryId, {
      name: 'Concurrente',
      salePrice: 100,
    }).expect(201);

    const preview = await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/preview')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        scope: 'PRODUCTS',
        productIds: [created.body.publicId],
        operation: 'INCREASE',
        percentage: 10,
      })
      .expect(201);

    const [first, second] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/pricing/bulk/apply')
        .set(CSRF_HEADER, '1')
        .set('Cookie', ownerCookie)
        .send({ previewToken: preview.body.previewToken }),
      request(app.getHttpServer())
        .post('/api/v1/pricing/bulk/apply')
        .set(CSRF_HEADER, '1')
        .set('Cookie', ownerCookie)
        .send({ previewToken: preview.body.previewToken }),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([201, 409]);
    expect(await historyCount(created.body.publicId)).toBe(1);
  });

  it('rolls back a bulk update when history insertion fails', async () => {
    const categoryId = await createCategory(ownerCookie, 'Bulk rollback');
    const created = await createProduct(ownerCookie, categoryId, {
      name: 'Bulk rollback producto',
      salePrice: 100,
    }).expect(201);

    const preview = await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/preview')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        scope: 'PRODUCTS',
        productIds: [created.body.publicId],
        operation: 'INCREASE',
        percentage: 10,
      })
      .expect(201);

    await dataSource.query(`
      CREATE OR REPLACE FUNCTION rentio_fail_price_history()
      RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'forced history failure';
      END;
      $$ LANGUAGE plpgsql;
    `);
    await dataSource.query(`
      CREATE TRIGGER rentio_fail_price_history
      BEFORE INSERT ON price_history
      FOR EACH ROW
      EXECUTE PROCEDURE rentio_fail_price_history();
    `);

    try {
      await request(app.getHttpServer())
        .post('/api/v1/pricing/bulk/apply')
        .set(CSRF_HEADER, '1')
        .set('Cookie', ownerCookie)
        .send({ previewToken: preview.body.previewToken })
        .expect(500);

      const stored = await dataSource.query(
        `SELECT sale_price FROM products WHERE public_id = $1`,
        [created.body.publicId],
      );
      expect(Number(stored[0].sale_price)).toBe(100);
      expect(await historyCount(created.body.publicId)).toBe(0);
    } finally {
      await dropHistoryFailureTrigger();
    }
  });
});
