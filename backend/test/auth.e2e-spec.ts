import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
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

describe('Auth (e2e)', () => {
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

  it('registers a user, starts a session and hides sensitive fields', async () => {
    const email = uniqueEmail('register');
    createdEmails.push(email);

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set(CSRF_HEADER, '1')
      .send({
        name: 'Ana Pérez',
        email: `  ${email.toUpperCase()}  `,
        password: 'password1',
      })
      .expect(201);

    expect(response.body).toEqual({
      publicId: expect.any(String),
      name: 'Ana Pérez',
      email,
    });
    expect(response.body).not.toHaveProperty('id');
    expect(response.body).not.toHaveProperty('passwordHash');
    expect(response.body).not.toHaveProperty('password_hash');

    const cookie = cookieHeader(response);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).not.toContain('Secure');

    const stored = await dataSource.query(
      `SELECT public_id, email, password_hash FROM users WHERE email = $1`,
      [email],
    );
    expect(stored).toHaveLength(1);
    expect(stored[0].public_id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(stored[0].password_hash).not.toBe('password1');

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', cookie.split(';')[0])
      .expect(200)
      .expect({
        publicId: response.body.publicId,
        name: 'Ana Pérez',
        email,
      });
  });

  it('rejects a duplicated email', async () => {
    const email = uniqueEmail('duplicate');
    createdEmails.push(email);
    const payload = {
      name: 'Luis Gómez',
      email,
      password: 'password1',
    };

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set(CSRF_HEADER, '1')
      .send(payload)
      .expect(201);

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set(CSRF_HEADER, '1')
      .send(payload)
      .expect(409);

    expect(response.body.message).toBe('El correo ya está registrado');
  });

  it('rejects invalid registration data', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set(CSRF_HEADER, '1')
      .send({
        name: 'A',
        email: 'no-es-un-correo',
        password: 'corta',
      })
      .expect(400);

    expect(response.body.statusCode).toBe(400);
    expect(JSON.stringify(response.body)).not.toContain('password_hash');
  });

  it('logs in with valid credentials and rejects invalid ones', async () => {
    const email = uniqueEmail('login');
    createdEmails.push(email);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set(CSRF_HEADER, '1')
      .send({
        name: 'María López',
        email,
        password: 'password1',
      })
      .expect(201);

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set(CSRF_HEADER, '1')
      .send({ email, password: 'password1' })
      .expect(200);

    expect(login.body.email).toBe(email);
    expect(cookieHeader(login)).toContain(AUTH_COOKIE_NAME);

    const invalid = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set(CSRF_HEADER, '1')
      .send({ email, password: 'wrong-password' })
      .expect(401);

    expect(invalid.body.message).toBe('Correo o contraseña incorrectos');

    const unknown = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set(CSRF_HEADER, '1')
      .send({ email: uniqueEmail('missing'), password: 'password1' })
      .expect(401);

    expect(unknown.body.message).toBe('Correo o contraseña incorrectos');
  });

  it('rejects inactive users with a generic credentials error path after password check', async () => {
    const email = uniqueEmail('inactive');
    createdEmails.push(email);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set(CSRF_HEADER, '1')
      .send({
        name: 'Usuario Inactivo',
        email,
        password: 'password1',
      })
      .expect(201);

    await dataSource.query(
      `UPDATE users SET is_active = false WHERE email = $1`,
      [email],
    );

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set(CSRF_HEADER, '1')
      .send({ email, password: 'password1' })
      .expect(401);

    expect(response.body.message).toBe('La cuenta no está activa');
  });

  it('protects private routes and rejects missing CSRF headers', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);

    const csrf = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'ana@rentio.test', password: 'password1' })
      .expect(403);

    expect(csrf.body.message).toBe('Solicitud CSRF rechazada');
  });

  it('clears the session cookie on logout', async () => {
    const email = uniqueEmail('logout');
    createdEmails.push(email);

    const register = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set(CSRF_HEADER, '1')
      .send({
        name: 'Cierre Sesión',
        email,
        password: 'password1',
      })
      .expect(201);

    const sessionCookie = cookieHeader(register).split(';')[0];

    const logout = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set(CSRF_HEADER, '1')
      .set('Cookie', sessionCookie)
      .expect(204);

    const cleared = cookieHeader(logout);
    expect(cleared).toContain(`${AUTH_COOKIE_NAME}=`);
    expect(cleared).toMatch(/Max-Age=0|Expires=/i);

    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
  });

  it('rejects an expired JWT', async () => {
    const email = uniqueEmail('expired');
    createdEmails.push(email);

    const register = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set(CSRF_HEADER, '1')
      .send({
        name: 'Token Vencido',
        email,
        password: 'password1',
      })
      .expect(201);

    const jwtService = app.get(JwtService);
    const expiredToken = jwtService.sign(
      { sub: register.body.publicId },
      { expiresIn: '1ms' },
    );

    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${expiredToken}`)
      .expect(401);
  });
});

describe('Auth rate limit (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('limits repeated authentication attempts', async () => {
    const email = uniqueEmail('ratelimit');

    for (let attempt = 0; attempt < 10; attempt += 1) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set(CSRF_HEADER, '1')
        .send({ email, password: 'password1' })
        .expect(401);
    }

    const blocked = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set(CSRF_HEADER, '1')
      .send({ email, password: 'password1' })
      .expect(429);

    expect(blocked.body.message).toBe(
      'Demasiados intentos. Probá de nuevo más tarde.',
    );
  });
});
