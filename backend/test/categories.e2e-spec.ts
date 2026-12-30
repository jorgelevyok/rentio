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

describe('Categories (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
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
        name: 'Usuario Categorías',
        email,
        password: 'password1',
      })
      .expect(201);

    return cookieHeader(response).split(';')[0];
  }

  it('rejects unauthenticated category requests', async () => {
    await request(app.getHttpServer()).get('/api/v1/categories').expect(401);
  });

  it('creates a category, generates a public UUID and hides internal ids', async () => {
    const cookie = await registerUser('create');

    const response = await request(app.getHttpServer())
      .post('/api/v1/categories')
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .send({
        name: '  Bebidas  ',
        description: '  Gaseosas y jugos  ',
      })
      .expect(201);

    expect(response.body).toEqual({
      publicId: expect.any(String),
      name: 'Bebidas',
      description: 'Gaseosas y jugos',
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(response.body).not.toHaveProperty('id');
    expect(response.body).not.toHaveProperty('userId');
    expect(response.body.publicId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );

    const stored = await dataSource.query(
      `SELECT public_id, name FROM categories WHERE public_id = $1`,
      [response.body.publicId],
    );
    expect(stored).toHaveLength(1);
    expect(stored[0].public_id).toBe(response.body.publicId);

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/categories/${response.body.publicId}`)
      .set('Cookie', cookie)
      .expect(200);

    expect(detail.body).toEqual(response.body);
  });

  it('rejects invalid category payloads', async () => {
    const cookie = await registerUser('invalid');

    await request(app.getHttpServer())
      .post('/api/v1/categories')
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .send({ name: '   ' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/categories')
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .send({ name: 'A'.repeat(101) })
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/v1/categories/not-a-uuid')
      .set('Cookie', cookie)
      .expect(400);
  });

  it('rejects duplicated names regardless of case and surrounding spaces', async () => {
    const cookie = await registerUser('duplicate');

    await request(app.getHttpServer())
      .post('/api/v1/categories')
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .send({ name: 'Lácteos' })
      .expect(201);

    const duplicate = await request(app.getHttpServer())
      .post('/api/v1/categories')
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .send({ name: '  lácteos  ' })
      .expect(409);

    expect(duplicate.body.message).toBe(
      'Ya existe una categoría con ese nombre',
    );
  });

  it('lists, searches, sorts and paginates only the authenticated user categories', async () => {
    const cookie = await registerUser('list');
    const otherCookie = await registerUser('other-list');

    await request(app.getHttpServer())
      .post('/api/v1/categories')
      .set(CSRF_HEADER, '1')
      .set('Cookie', otherCookie)
      .send({ name: 'Ajena' })
      .expect(201);

    for (const name of ['Zapatos', 'Abrigos', 'Buzos']) {
      await request(app.getHttpServer())
        .post('/api/v1/categories')
        .set(CSRF_HEADER, '1')
        .set('Cookie', cookie)
        .send({ name })
        .expect(201);
    }

    const list = await request(app.getHttpServer())
      .get('/api/v1/categories')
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
      'Abrigos',
      'Buzos',
    ]);
    expect(
      list.body.data.every((item: { name: string }) => item.name !== 'Ajena'),
    ).toBe(true);

    const search = await request(app.getHttpServer())
      .get('/api/v1/categories')
      .query({ search: 'buz' })
      .set('Cookie', cookie)
      .expect(200);

    expect(search.body.data).toHaveLength(1);
    expect(search.body.data[0].name).toBe('Buzos');

    await request(app.getHttpServer())
      .get('/api/v1/categories')
      .query({ limit: 101 })
      .set('Cookie', cookie)
      .expect(400);
  });

  it('isolates category access between users', async () => {
    const ownerCookie = await registerUser('owner');
    const strangerCookie = await registerUser('stranger');

    const created = await request(app.getHttpServer())
      .post('/api/v1/categories')
      .set(CSRF_HEADER, '1')
      .set('Cookie', ownerCookie)
      .send({ name: 'Privada' })
      .expect(201);

    await request(app.getHttpServer())
      .get(`/api/v1/categories/${created.body.publicId}`)
      .set('Cookie', strangerCookie)
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/api/v1/categories/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', strangerCookie)
      .send({ name: 'Hackeada' })
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/api/v1/categories/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', strangerCookie)
      .expect(404);
  });

  it('updates and deletes an owned category', async () => {
    const cookie = await registerUser('update');

    const created = await request(app.getHttpServer())
      .post('/api/v1/categories')
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .send({ name: 'Snacks', description: 'Picadas' })
      .expect(201);

    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/categories/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .send({ name: 'Snacks', description: 'Snacks salados' })
      .expect(200);

    expect(updated.body.name).toBe('Snacks');
    expect(updated.body.description).toBe('Snacks salados');
    expect(updated.body.updatedAt >= created.body.updatedAt).toBe(true);

    await request(app.getHttpServer())
      .delete(`/api/v1/categories/${created.body.publicId}`)
      .set(CSRF_HEADER, '1')
      .set('Cookie', cookie)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/api/v1/categories/${created.body.publicId}`)
      .set('Cookie', cookie)
      .expect(404);
  });
});
