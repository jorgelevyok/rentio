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

describe('Dashboard (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let emptyCookie: string;
  let ownerCookie: string;
  let strangerCookie: string;
  let inactiveCookie: string;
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

    emptyCookie = await registerUser('dash-empty');
    ownerCookie = await registerUser('dash-owner');
    strangerCookie = await registerUser('dash-stranger');
    inactiveCookie = await registerUser('dash-inactive');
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
        name: 'Usuario Dashboard',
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
        name: 'Producto',
        categoryId,
        costPrice: 80,
        salePrice: 100,
        ...payload,
      });
  }

  it('rejects unauthenticated dashboard requests', async () => {
    await request(app.getHttpServer()).get('/api/v1/dashboard/summary').expect(401);
    await request(app.getHttpServer())
      .get('/api/v1/dashboard/analytics')
      .expect(401);
  });

  it('returns zeros and null averages when the user has no products', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/dashboard/summary')
      .set('Cookie', emptyCookie)
      .expect(200);

    expect(response.body).toMatchObject({
      totalProducts: 0,
      activeProducts: 0,
      inactiveProducts: 0,
      averageMargin: null,
      averageUnitProfit: null,
      lowMarginProducts: 0,
      negativeMarginProducts: 0,
      totalCategories: 0,
      lowMarginThreshold: 15,
      profitabilityDistribution: { healthy: 0, low: 0, negative: 0 },
      categoryMargins: { items: [], total: 0, truncated: false, limit: 8 },
      lowMarginProductItems: [],
    });
    expect(response.body.averageMargin).not.toBeNaN();
    expect(JSON.stringify(response.body)).not.toContain('Infinity');
  });

  it('returns null averages when the user has no active products', async () => {
    const categoryId = await createCategory(inactiveCookie, 'Inactivos');
    await createProduct(inactiveCookie, categoryId, {
      name: 'Pausado',
      isActive: false,
    }).expect(201);

    const response = await request(app.getHttpServer())
      .get('/api/v1/dashboard/summary')
      .set('Cookie', inactiveCookie)
      .expect(200);

    expect(response.body.totalProducts).toBe(1);
    expect(response.body.activeProducts).toBe(0);
    expect(response.body.inactiveProducts).toBe(1);
    expect(response.body.averageMargin).toBeNull();
    expect(response.body.averageUnitProfit).toBeNull();
    expect(response.body.lowMarginProducts).toBe(0);
    expect(response.body.profitabilityDistribution).toEqual({
      healthy: 0,
      low: 0,
      negative: 0,
    });
  });

  it('calculates catalog indicators from active products only', async () => {
    const drinks = await createCategory(ownerCookie, 'Bebidas');
    const food = await createCategory(ownerCookie, 'Almacén');
    const emptyCategory = await createCategory(ownerCookie, 'Vacía');

    await createProduct(ownerCookie, drinks, {
      name: 'Alto margen',
      costPrice: 10,
      salePrice: 20,
    }).expect(201);
    await createProduct(ownerCookie, drinks, {
      name: 'Margen bajo',
      costPrice: 90,
      salePrice: 100,
    }).expect(201);
    await createProduct(ownerCookie, food, {
      name: 'Margen negativo',
      costPrice: 120,
      salePrice: 100,
    }).expect(201);
    await createProduct(ownerCookie, food, {
      name: 'Margen cero',
      costPrice: 50,
      salePrice: 50,
    }).expect(201);
    const inactive = await createProduct(ownerCookie, food, {
      name: 'Inactivo caro',
      costPrice: 1,
      salePrice: 100,
      isActive: false,
    }).expect(201);
    const deleted = await createProduct(ownerCookie, food, {
      name: 'Eliminado',
      costPrice: 1,
      salePrice: 100,
    }).expect(201);

    await request(app.getHttpServer())
      .delete(`/api/v1/products/${deleted.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .expect(204);

    const response = await request(app.getHttpServer())
      .get('/api/v1/dashboard/summary')
      .set('Cookie', ownerCookie)
      .expect(200);

    expect(response.body.totalProducts).toBe(5);
    expect(response.body.activeProducts).toBe(4);
    expect(response.body.inactiveProducts).toBe(1);
    expect(response.body.totalCategories).toBe(3);
    expect(response.body.averageMargin).toBe(10);
    expect(response.body.averageUnitProfit).toBe(0);
    expect(response.body.lowMarginProducts).toBe(3);
    expect(response.body.negativeMarginProducts).toBe(1);
    expect(response.body.profitabilityDistribution).toEqual({
      healthy: 1,
      low: 2,
      negative: 1,
    });
    expect(
      response.body.profitabilityDistribution.healthy +
        response.body.profitabilityDistribution.low +
        response.body.profitabilityDistribution.negative,
    ).toBe(response.body.activeProducts);

    const categoryNames = response.body.categoryMargins.items.map(
      (item: { name: string }) => item.name,
    );
    expect(categoryNames).toEqual(['Almacén', 'Bebidas']);
    expect(categoryNames).not.toContain('Vacía');
    expect(response.body.categoryMargins.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          publicId: drinks,
          name: 'Bebidas',
          activeProducts: 2,
          averageMargin: 30,
        }),
        expect.objectContaining({
          publicId: food,
          name: 'Almacén',
          activeProducts: 2,
          averageMargin: -10,
        }),
      ]),
    );
    expect(emptyCategory).toEqual(expect.any(String));
    expect(inactive.body.publicId).toEqual(expect.any(String));

    expect(response.body.lowMarginProductItems).toHaveLength(3);
    expect(response.body.lowMarginProductItems[0]).toMatchObject({
      name: 'Margen negativo',
      costPrice: 120,
      salePrice: 100,
      unitProfit: -20,
      profitMargin: -20,
    });
    expect(response.body.lowMarginProductItems[1].name).toBe('Margen cero');
    expect(response.body.lowMarginProductItems[2].name).toBe('Margen bajo');
    expect(response.body.lowMarginProductItems[0].publicId).toEqual(
      expect.any(String),
    );
    expect(response.body.lowMarginProductItems[0].id).toBeUndefined();
  });

  it('uses the arithmetic average of individual margins', async () => {
    const cookie = strangerCookie;
    const categoryId = await createCategory(cookie, 'Promedio');
    await createProduct(cookie, categoryId, {
      name: 'Chico',
      costPrice: 10,
      salePrice: 20,
    }).expect(201);
    await createProduct(cookie, categoryId, {
      name: 'Grande',
      costPrice: 80,
      salePrice: 100,
    }).expect(201);

    const response = await request(app.getHttpServer())
      .get('/api/v1/dashboard/summary')
      .set('Cookie', cookie)
      .expect(200);

    expect(response.body.averageMargin).toBe(35);
    expect(response.body.averageUnitProfit).toBe(15);
  });

  it('isolates dashboard indicators between users', async () => {
    const ownerSummary = await request(app.getHttpServer())
      .get('/api/v1/dashboard/summary')
      .set('Cookie', ownerCookie)
      .expect(200);
    const strangerSummary = await request(app.getHttpServer())
      .get('/api/v1/dashboard/summary')
      .set('Cookie', strangerCookie)
      .expect(200);

    expect(ownerSummary.body.activeProducts).toBe(4);
    expect(strangerSummary.body.activeProducts).toBe(2);
    expect(strangerSummary.body.lowMarginProductItems).toHaveLength(0);
  });

  it('limits the category chart and reports truncation', async () => {
    const cookie = emptyCookie;

    for (let index = 1; index <= 9; index += 1) {
      const categoryId = await createCategory(
        cookie,
        `Cat ${String(index).padStart(2, '0')}`,
      );
      await createProduct(cookie, categoryId, {
        name: `Prod ${index}`,
        costPrice: 80,
        salePrice: 100,
      }).expect(201);
    }

    const response = await request(app.getHttpServer())
      .get('/api/v1/dashboard/summary')
      .set('Cookie', cookie)
      .expect(200);

    expect(response.body.categoryMargins.total).toBe(9);
    expect(response.body.categoryMargins.truncated).toBe(true);
    expect(response.body.categoryMargins.limit).toBe(8);
    expect(response.body.categoryMargins.items).toHaveLength(8);
    expect(response.body.categoryMargins.items[0].name).toBe('Cat 01');
    expect(response.body.categoryMargins.items[7].name).toBe('Cat 08');
  });

  it('returns at most 10 low margin products ordered by margin', async () => {
    const cookie = inactiveCookie;
    const categoryId = await createCategory(cookie, 'Revisión');

    for (let index = 1; index <= 11; index += 1) {
      await createProduct(cookie, categoryId, {
        name: `Bajo ${String(index).padStart(2, '0')}`,
        costPrice: 90 + index,
        salePrice: 100,
      }).expect(201);
    }

    const response = await request(app.getHttpServer())
      .get('/api/v1/dashboard/summary')
      .set('Cookie', cookie)
      .expect(200);

    expect(response.body.lowMarginProducts).toBe(11);
    expect(response.body.lowMarginProductItems).toHaveLength(10);
    expect(response.body.lowMarginProductItems[0].name).toBe('Bajo 11');
    expect(response.body.lowMarginProductItems[0].profitMargin).toBe(-1);
    expect(response.body.lowMarginProductItems[9].name).toBe('Bajo 02');
  });

  it('groups price updates by UTC day and fills empty days', async () => {
    const categoryId = await createCategory(ownerCookie, 'Historial dash');
    const created = await createProduct(ownerCookie, categoryId, {
      name: 'Cambio diario',
      costPrice: 80,
      salePrice: 100,
    }).expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ salePrice: 110 })
      .expect(200);

    const response = await request(app.getHttpServer())
      .get('/api/v1/dashboard/analytics')
      .query({ period: 7 })
      .set('Cookie', ownerCookie)
      .expect(200);

    expect(response.body.periodDays).toBe(7);
    expect(response.body.timezone).toBe('UTC');
    expect(response.body.grouping).toBe('utc-day');
    expect(response.body.endDate).toBe(utcToday());
    expect(response.body.updatesByDate).toHaveLength(7);
    expect(response.body.updatesByDate[0].date < response.body.updatesByDate[6].date).toBe(
      true,
    );

    const today = response.body.updatesByDate.find(
      (item: { date: string }) => item.date === utcToday(),
    );
    expect(today.total).toBeGreaterThanOrEqual(1);
    expect(today.manual).toBeGreaterThanOrEqual(1);
    expect(
      response.body.updatesByDate.some(
        (item: { total: number }) => item.total === 0,
      ),
    ).toBe(true);
  });

  it('defaults analytics to 30 days and accepts 90 days', async () => {
    const defaultResponse = await request(app.getHttpServer())
      .get('/api/v1/dashboard/analytics')
      .set('Cookie', ownerCookie)
      .expect(200);
    const ninety = await request(app.getHttpServer())
      .get('/api/v1/dashboard/analytics')
      .query({ period: 90 })
      .set('Cookie', ownerCookie)
      .expect(200);

    expect(defaultResponse.body.periodDays).toBe(30);
    expect(defaultResponse.body.updatesByDate).toHaveLength(30);
    expect(ninety.body.periodDays).toBe(90);
    expect(ninety.body.updatesByDate).toHaveLength(90);
  });

  it('rejects invalid analytics periods', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/dashboard/analytics')
      .query({ period: 15 })
      .set('Cookie', ownerCookie)
      .expect(400);
  });

  it('does not include another user history in analytics', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/dashboard/analytics')
      .query({ period: 7 })
      .set('Cookie', strangerCookie)
      .expect(200);

    const totals = response.body.updatesByDate.reduce(
      (sum: number, item: { total: number }) => sum + item.total,
      0,
    );
    expect(totals).toBe(0);
  });
});
