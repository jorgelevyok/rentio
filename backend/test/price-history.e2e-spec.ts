import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { AUTH_COOKIE_NAME } from './../src/auth/auth-cookie.js';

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

function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

describe('Price history (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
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

    if (!dataSource.isInitialized) {
      await dataSource.initialize();
    }

    ownerCookie = await registerUser('history-owner');
    strangerCookie = await registerUser('history-stranger');
  });

  afterAll(async () => {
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
        name: 'Usuario Historial',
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

  it('rejects unauthenticated history requests', async () => {
    await request(app.getHttpServer()).get('/api/v1/price-history').expect(401);
  });

  it('lists paginated history and supports search, filters and sorting', async () => {
    const categoryId = await createCategory(ownerCookie, 'Historial');
    const yerba = await createProduct(ownerCookie, categoryId, {
      name: 'Yerba mate',
      sku: 'YER-01',
      costPrice: 80,
      salePrice: 100,
    }).expect(201);
    const cafe = await createProduct(ownerCookie, categoryId, {
      name: 'Café molido',
      sku: 'CAF-01',
      costPrice: 50,
      salePrice: 80,
    }).expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${yerba.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ salePrice: 120 })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${cafe.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ costPrice: 55 })
      .expect(200);

    const applied = await request(app.getHttpServer())
      .post('/api/v1/pricing/apply')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        productId: yerba.body.publicId,
        desiredMargin: 30,
        expectedCostPrice: 80,
        expectedSalePrice: 120,
        expectedUpdatedAt: (
          await request(app.getHttpServer())
            .get(`/api/v1/products/${yerba.body.publicId}`)
            .set('Cookie', ownerCookie)
            .expect(200)
        ).body.updatedAt,
      })
      .expect(201);

    expect(applied.body.applied).toBe(true);

    const preview = await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/preview')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({
        scope: 'PRODUCTS',
        productIds: [cafe.body.publicId],
        operation: 'INCREASE',
        percentage: 10,
        reason: 'Ajuste masivo',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/pricing/bulk/apply')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ previewToken: preview.body.previewToken })
      .expect(201);

    const listed = await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .set('Cookie', ownerCookie)
      .expect(200);

    expect(listed.body.meta).toMatchObject({
      page: 1,
      limit: 10,
      total: 4,
      totalPages: 1,
    });
    expect(listed.body.data).toHaveLength(4);
    expect(listed.body.data[0].createdAt >= listed.body.data[1].createdAt).toBe(
      true,
    );
    expect(listed.body.data[0].id).toBeUndefined();
    expect(listed.body.data[0].product.id).toBeUndefined();

    const searched = await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ search: 'YER-01' })
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(searched.body.data.every((item: { product: { sku: string } }) => item.product.sku === 'YER-01')).toBe(
      true,
    );

    const byProduct = await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ productId: cafe.body.publicId })
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(byProduct.body.meta.total).toBe(2);

    const byType = await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ changeType: 'CALCULATOR' })
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(byType.body.meta.total).toBe(1);
    expect(byType.body.data[0].changeType).toBe('CALCULATOR');

    const bulk = await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ changeType: 'BULK_UPDATE' })
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(bulk.body.data[0].batchId).toEqual(expect.any(String));

    const byBatch = await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ batchId: bulk.body.data[0].batchId })
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(byBatch.body.meta.total).toBe(1);

    const today = utcToday();
    const byDate = await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ dateFrom: today, dateTo: today })
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(byDate.body.meta.total).toBe(4);

    const ascending = await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ sortOrder: 'asc' })
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(
      ascending.body.data[0].createdAt <= ascending.body.data[1].createdAt,
    ).toBe(true);

    const paged = await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ page: 2, limit: 2 })
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(paged.body.meta).toMatchObject({
      page: 2,
      limit: 2,
      total: 4,
      totalPages: 2,
    });
    expect(paged.body.data).toHaveLength(2);

    const costOnly = listed.body.data.find(
      (item: { product: { publicId: string }; costChangedOnly: boolean }) =>
        item.product.publicId === cafe.body.publicId && item.costChangedOnly,
    );
    expect(costOnly).toBeDefined();
  });

  it('returns historical calculations from stored prices', async () => {
    const listed = await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ changeType: 'MANUAL', search: 'Yerba' })
      .set('Cookie', ownerCookie)
      .expect(200);

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/price-history/${listed.body.data[0].publicId}`)
      .set('Cookie', ownerCookie)
      .expect(200);

    expect(detail.body).toMatchObject({
      previousCostPrice: 80,
      newCostPrice: 80,
      previousSalePrice: 100,
      newSalePrice: 120,
      previousUnitProfit: 20,
      newUnitProfit: 40,
      previousProfitMargin: 20,
      newProfitMargin: 33.33,
      costPriceChange: 0,
      salePriceChange: 20,
      costPriceChangePercent: 0,
      salePriceChangePercent: 20,
      changeType: 'MANUAL',
    });
    expect(detail.body.id).toBeUndefined();
    expect(detail.body.product.deleted).toBe(false);
  });

  it('returns null percentage change when the previous cost is zero', async () => {
    const categoryId = await createCategory(ownerCookie, 'Costo cero');
    const created = await createProduct(ownerCookie, categoryId, {
      name: 'Sin costo inicial',
      costPrice: 0,
      salePrice: 100,
    }).expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ costPrice: 40 })
      .expect(200);

    const listed = await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ productId: created.body.publicId })
      .set('Cookie', ownerCookie)
      .expect(200);

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/price-history/${listed.body.data[0].publicId}`)
      .set('Cookie', ownerCookie)
      .expect(200);

    expect(detail.body.previousCostPrice).toBe(0);
    expect(detail.body.costPriceChangePercent).toBeNull();
    expect(detail.body.salePriceChangePercent).toBe(0);
  });

  it('keeps history available after a product is renamed or deleted', async () => {
    const categoryId = await createCategory(ownerCookie, 'Borrados');
    const created = await createProduct(ownerCookie, categoryId, {
      name: 'Nombre original',
      sku: 'DEL-01',
      costPrice: 70,
      salePrice: 100,
    }).expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ name: 'Nombre actual', salePrice: 130 })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .expect(204);

    const listed = await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ productId: created.body.publicId })
      .set('Cookie', ownerCookie)
      .expect(200);

    expect(listed.body.meta.total).toBe(1);
    expect(listed.body.data[0].product.name).toBe('Nombre actual');
    expect(listed.body.data[0].product.deleted).toBe(true);

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/price-history/${listed.body.data[0].publicId}`)
      .set('Cookie', ownerCookie)
      .expect(200);

    expect(detail.body.product.deleted).toBe(true);
    expect(detail.body.newSalePrice).toBe(130);
  });

  it('isolates history between users and hides foreign records', async () => {
    const ownerList = await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .set('Cookie', ownerCookie)
      .expect(200);
    const historyId = ownerList.body.data[0].publicId as string;

    const strangerList = await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .set('Cookie', strangerCookie)
      .expect(200);
    expect(strangerList.body.meta.total).toBe(0);

    await request(app.getHttpServer())
      .get(`/api/v1/price-history/${historyId}`)
      .set('Cookie', strangerCookie)
      .expect(404);
  });

  it('rejects invalid identifiers and query parameters', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/price-history/not-a-uuid')
      .set('Cookie', ownerCookie)
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/v1/price-history/11111111-1111-4111-8111-111111111111')
      .set('Cookie', ownerCookie)
      .expect(404);

    await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ changeType: 'SALE' })
      .set('Cookie', ownerCookie)
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ limit: 101 })
      .set('Cookie', ownerCookie)
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ dateFrom: '2026-12-31', dateTo: '2026-12-01' })
      .set('Cookie', ownerCookie)
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ dateFrom: '2026-02-31' })
      .set('Cookie', ownerCookie)
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/v1/price-history')
      .query({ productId: 'abc' })
      .set('Cookie', ownerCookie)
      .expect(400);
  });

  it('does not expose write operations for history records', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/price-history')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({})
      .expect(404);

    await request(app.getHttpServer())
      .delete('/api/v1/price-history/11111111-1111-4111-8111-111111111111')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .expect(404);
  });
});
