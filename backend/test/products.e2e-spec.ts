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

describe('Products (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let ownerCookie: string;
  let strangerCookie: string;
  let listCookie: string;
  let otherListCookie: string;
  let deleteCookie: string;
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

    ownerCookie = await registerUser('owner');
    strangerCookie = await registerUser('stranger');
    listCookie = await registerUser('list');
    otherListCookie = await registerUser('other-list');
    deleteCookie = await registerUser('delete');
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
        name: 'Usuario Productos',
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
        costPrice: 1000,
        salePrice: 1500,
        ...payload,
      });
  }

  it('rejects unauthenticated product requests', async () => {
    await request(app.getHttpServer()).get('/api/v1/products').expect(401);
  });

  it('creates a product, generates a public UUID and returns profitability', async () => {
    const cookie = ownerCookie;
    const categoryId = await createCategory(cookie, 'Almacén');

    const response = await createProduct(cookie, categoryId, {
      name: '  Yerba mate  ',
      description: '  Suave  ',
      sku: '  YER-01  ',
      costPrice: 80.5,
      salePrice: 100.5,
    }).expect(201);

    expect(response.body).toEqual({
      publicId: expect.any(String),
      name: 'Yerba mate',
      description: 'Suave',
      sku: 'YER-01',
      category: {
        publicId: categoryId,
        name: 'Almacén',
      },
      costPrice: 80.5,
      salePrice: 100.5,
      unitProfit: 20,
      profitMargin: 19.9,
      isActive: true,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(response.body).not.toHaveProperty('id');
    expect(response.body).not.toHaveProperty('userId');
    expect(response.body).not.toHaveProperty('categoryId');
    expect(response.body.publicId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );

    const stored = await dataSource.query(
      `SELECT public_id, sku, cost_price, sale_price FROM products WHERE public_id = $1`,
      [response.body.publicId],
    );
    expect(stored).toHaveLength(1);
    expect(stored[0].public_id).toBe(response.body.publicId);
    expect(stored[0].sku).toBe('YER-01');
  });

  it('rejects invalid product payloads and monetary values', async () => {
    const cookie = ownerCookie;
    const categoryId = await createCategory(cookie, 'Validación');

    await createProduct(cookie, categoryId, { name: '   ' }).expect(400);
    await createProduct(cookie, categoryId, { name: 'A'.repeat(151) }).expect(
      400,
    );
    await createProduct(cookie, categoryId, { costPrice: -1 }).expect(400);
    await createProduct(cookie, categoryId, { salePrice: 0 }).expect(400);
    await createProduct(cookie, categoryId, { costPrice: 10.999 }).expect(400);
    await createProduct(cookie, categoryId, {
      salePrice: Number.POSITIVE_INFINITY,
    }).expect(400);
    await createProduct(cookie, categoryId, {
      categoryId: '11111111-1111-4111-8111-111111111111',
    }).expect(404);
    await createProduct(cookie, categoryId, {
      unitProfit: 10,
      profitMargin: 20,
    }).expect(400);

    await request(app.getHttpServer())
      .get('/api/v1/products/not-a-uuid')
      .set('Cookie', cookie)
      .expect(400);
  });

  it('allows a sale price below cost and reports a negative margin', async () => {
    const cookie = ownerCookie;
    const categoryId = await createCategory(cookie, 'Ofertas');

    const response = await createProduct(cookie, categoryId, {
      name: 'Producto en pérdida',
      costPrice: 120,
      salePrice: 100,
    }).expect(201);

    expect(response.body.unitProfit).toBe(-20);
    expect(response.body.profitMargin).toBe(-20);
  });

  it('rejects duplicated SKUs regardless of case and surrounding spaces', async () => {
    const cookie = ownerCookie;
    const categoryId = await createCategory(cookie, 'SKU');

    await createProduct(cookie, categoryId, {
      name: 'Uno',
      sku: 'ABC-1',
    }).expect(201);

    const duplicate = await createProduct(cookie, categoryId, {
      name: 'Dos',
      sku: '  abc-1  ',
    }).expect(409);

    expect(duplicate.body.message).toBe('Ya existe un producto con ese SKU');
  });

  it('rejects a category that belongs to another user', async () => {
    const foreignCategoryId = await createCategory(ownerCookie, 'Ajena');

    await createProduct(strangerCookie, foreignCategoryId, {
      name: 'Intento',
    }).expect(404);
  });

  it('lists, searches, filters, sorts and paginates only owned products', async () => {
    const cookie = listCookie;
    const otherCookie = otherListCookie;
    const drinks = await createCategory(cookie, 'Bebidas');
    const snacks = await createCategory(cookie, 'Snacks');
    const otherCategory = await createCategory(otherCookie, 'Ajena');

    await createProduct(otherCookie, otherCategory, {
      name: 'Producto ajeno',
      sku: 'AJENO',
    }).expect(201);

    await createProduct(cookie, drinks, {
      name: 'Agua',
      sku: 'AGU-1',
      costPrice: 10,
      salePrice: 20,
    }).expect(201);
    await createProduct(cookie, snacks, {
      name: 'Alfajor',
      sku: 'ALF-1',
      costPrice: 30,
      salePrice: 50,
      isActive: false,
    }).expect(201);
    await createProduct(cookie, drinks, {
      name: 'Jugo',
      sku: 'JUG-1',
      costPrice: 15,
      salePrice: 40,
    }).expect(201);

    const list = await request(app.getHttpServer())
      .get('/api/v1/products')
      .query({ page: 1, limit: 2, sortBy: 'name', sortOrder: 'asc' })
      .set('Cookie', cookie)
      .expect(200);

    expect(list.body.meta).toEqual({
      total: 3,
      page: 1,
      limit: 2,
      totalPages: 2,
    });
    expect(list.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Agua',
      'Alfajor',
    ]);
    expect(
      list.body.data.every(
        (item: { name: string }) => item.name !== 'Producto ajeno',
      ),
    ).toBe(true);

    const search = await request(app.getHttpServer())
      .get('/api/v1/products')
      .query({ search: 'alf' })
      .set('Cookie', cookie)
      .expect(200);

    expect(search.body.data).toHaveLength(1);
    expect(search.body.data[0].name).toBe('Alfajor');

    const skuSearch = await request(app.getHttpServer())
      .get('/api/v1/products')
      .query({ search: 'jug-1' })
      .set('Cookie', cookie)
      .expect(200);

    expect(skuSearch.body.data).toHaveLength(1);
    expect(skuSearch.body.data[0].sku).toBe('JUG-1');

    const byCategory = await request(app.getHttpServer())
      .get('/api/v1/products')
      .query({ categoryId: drinks })
      .set('Cookie', cookie)
      .expect(200);

    expect(
      byCategory.body.data.map((item: { name: string }) => item.name),
    ).toEqual(['Agua', 'Jugo']);

    const inactive = await request(app.getHttpServer())
      .get('/api/v1/products')
      .query({ isActive: false })
      .set('Cookie', cookie)
      .expect(200);

    expect(inactive.body.data).toHaveLength(1);
    expect(inactive.body.data[0].name).toBe('Alfajor');

    const byPrice = await request(app.getHttpServer())
      .get('/api/v1/products')
      .query({ sortBy: 'salePrice', sortOrder: 'desc' })
      .set('Cookie', cookie)
      .expect(200);

    expect(
      byPrice.body.data.map((item: { name: string }) => item.name),
    ).toEqual(['Alfajor', 'Jugo', 'Agua']);

    await request(app.getHttpServer())
      .get('/api/v1/products')
      .query({ limit: 101 })
      .set('Cookie', cookie)
      .expect(400);
  });

  it('isolates product access between users', async () => {
    const categoryId = await createCategory(ownerCookie, 'Privada');
    const created = await createProduct(ownerCookie, categoryId, {
      name: 'Privado',
    }).expect(201);

    await request(app.getHttpServer())
      .get(`/api/v1/products/${created.body.publicId}`)
      .set('Cookie', strangerCookie)
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', strangerCookie)
      .send({ name: 'Hackeado' })
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', strangerCookie)
      .expect(404);
  });

  it('updates a product and recalculates profitability', async () => {
    const cookie = ownerCookie;
    const firstCategory = await createCategory(cookie, 'Original');
    const secondCategory = await createCategory(cookie, 'Nueva');
    const created = await createProduct(cookie, firstCategory, {
      name: 'Galletas',
      sku: 'GAL-1',
      costPrice: 10,
      salePrice: 20,
    }).expect(201);

    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .send({
        name: 'Galletas dulces',
        categoryId: secondCategory,
        costPrice: 12.5,
        salePrice: 25,
        isActive: false,
      })
      .expect(200);

    expect(updated.body.name).toBe('Galletas dulces');
    expect(updated.body.category.publicId).toBe(secondCategory);
    expect(updated.body.costPrice).toBe(12.5);
    expect(updated.body.salePrice).toBe(25);
    expect(updated.body.unitProfit).toBe(12.5);
    expect(updated.body.profitMargin).toBe(50);
    expect(updated.body.isActive).toBe(false);
    expect(updated.body.updatedAt >= created.body.updatedAt).toBe(true);
  });

  it('soft deletes a product and excludes it from later queries', async () => {
    const cookie = deleteCookie;
    const categoryId = await createCategory(cookie, 'Borrar');
    const created = await createProduct(cookie, categoryId, {
      name: 'Temporal',
      sku: 'TMP-1',
    }).expect(201);

    await request(app.getHttpServer())
      .delete(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/api/v1/products/${created.body.publicId}`)
      .set('Cookie', cookie)
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .send({ name: 'No debería' })
      .expect(404);

    const list = await request(app.getHttpServer())
      .get('/api/v1/products')
      .set('Cookie', cookie)
      .expect(200);

    expect(list.body.data).toHaveLength(0);

    const stored = await dataSource.query(
      `SELECT deleted_at FROM products WHERE public_id = $1`,
      [created.body.publicId],
    );
    expect(stored).toHaveLength(1);
    expect(stored[0].deleted_at).not.toBeNull();

    await createProduct(cookie, categoryId, {
      name: 'Reutilizado',
      sku: 'TMP-1',
    }).expect(201);
  });

  it('prevents deleting a category that still has associated products', async () => {
    const cookie = ownerCookie;
    const categoryId = await createCategory(cookie, 'Con productos');
    const created = await createProduct(cookie, categoryId, {
      name: 'Asociado',
    }).expect(201);

    const conflict = await request(app.getHttpServer())
      .delete(`/api/v1/categories/${categoryId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .expect(409);

    expect(conflict.body.message).toBe(
      'No se puede eliminar la categoría porque tiene productos asociados',
    );

    await request(app.getHttpServer())
      .delete(`/api/v1/products/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .expect(204);

    const stillBlocked = await request(app.getHttpServer())
      .delete(`/api/v1/categories/${categoryId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .expect(409);

    expect(stillBlocked.body.message).toBe(
      'No se puede eliminar la categoría porque tiene productos asociados',
    );
  });
});
