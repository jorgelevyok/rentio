# Rentio — Backend

API de Rentio, construida con Node.js, NestJS, TypeScript, TypeORM y PostgreSQL.

La documentación general está en [`../README.md`](../README.md). El frontend está en [`../frontend`](../frontend).

## Tecnologías

- Node.js
- NestJS 12
- TypeScript en modo estricto
- TypeORM y PostgreSQL
- ESLint y Prettier
- Vitest

## Requisitos

- Node.js 20 o superior
- npm
- PostgreSQL en ejecución

## Configuración

Copiá el archivo de ejemplo y ajustá los valores:

```bash
copy .env.example .env
```

En macOS o Linux, usá `cp .env.example .env`.

| Variable            | Descripción                                            | Valor de ejemplo                             |
| ------------------- | ------------------------------------------------------ | -------------------------------------------- |
| `NODE_ENV`          | Entorno de ejecución                                   | `development`                                |
| `PORT`              | Puerto HTTP                                            | `3000`                                       |
| `CORS_ORIGIN`       | Orígenes permitidos, separados por coma                | `http://localhost:5173`                      |
| `DATABASE_HOST`     | Host de PostgreSQL                                     | `localhost`                                  |
| `DATABASE_PORT`     | Puerto de PostgreSQL                                   | `5432`                                       |
| `DATABASE_USER`     | Usuario de PostgreSQL                                  | `postgres`                                   |
| `DATABASE_PASSWORD` | Contraseña de PostgreSQL                               | `change-me`                                  |
| `DATABASE_NAME`     | Nombre de la base                                      | `rentio`                                     |
| `JWT_SECRET`        | Secreto de firma del JWT, mínimo 32 bytes              | `change-me-to-a-random-secret-with-32-bytes` |
| `JWT_EXPIRES_IN`    | Duración del JWT (`ms`, `s`, `m`, `h` o `d`)           | `24h`                                        |
| `AUTH_RATE_LIMIT`   | Intentos permitidos por IP y endpoint de autenticación | `10`                                         |
| `AUTH_RATE_TTL_MS`  | Ventana de la limitación, en milisegundos              | `60000`                                      |

Los scripts `start`, `start:dev` y `start:debug` cargan `.env` con `--env-file`. ConfigModule también lee `.env` y valida las variables obligatorias al arrancar.

La API usa el prefijo global `/api/v1`. CORS queda habilitado con `credentials: true` solo para los orígenes de `CORS_ORIGIN`.

## Autenticación

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`

## Productos

- `GET /api/v1/products`
- `GET /api/v1/products/:id`
- `POST /api/v1/products`
- `PATCH /api/v1/products/:id`
- `DELETE /api/v1/products/:id`

El parámetro `:id` es el UUID público. Los identificadores numéricos internos no se exponen.

## Dashboard e historial

- `GET /api/v1/dashboard/summary`
- `GET /api/v1/dashboard/analytics?period=7|30|90`
- `GET /api/v1/price-history`
- `GET /api/v1/price-history/:id`

Los indicadores actuales del catálogo se calculan en PostgreSQL a partir de productos no eliminados. El margen promedio es el promedio aritmético de los márgenes individuales de los productos activos. El período de analytics solo afecta las modificaciones históricas.

`price_history.created_at` se almacena y consulta en UTC. Analytics agrupa las modificaciones por día UTC e incluye los días sin cambios. El frontend presenta las fechas del historial en `America/Argentina/Buenos_Aires`. El historial es inmutable: no hay endpoints de escritura.

### Contrato monetario

- El cliente envía `costPrice` y `salePrice` como números JSON con hasta 2 decimales.
- El backend responde `costPrice`, `salePrice`, `unitProfit` y `profitMargin` como números con hasta 2 decimales.
- `unitProfit = salePrice - costPrice`.
- `profitMargin = ((salePrice - costPrice) / salePrice) * 100`, redondeado a 2 decimales.
- El backend es la fuente de verdad de esos cálculos. El cliente no envía ganancias ni márgenes para persistirlos.
- Un precio de venta inferior al costo es válido y produce ganancia y margen negativos.

El JWT se guarda en la cookie HttpOnly `rentio_access_token`, con `SameSite=Lax`. En producción, bajo HTTPS, la cookie también usa `Secure`. El frontend y el backend deben servirse como sitios compatibles con cookies de mismo sitio, por ejemplo `localhost:5173` y `localhost:3000`.

Las operaciones que modifican datos requieren el encabezado `X-Rentio-CSRF: 1`. Un formulario de otro origen no puede enviar ese encabezado personalizado sin una solicitud CORS autorizada.

Los endpoints de registro e inicio de sesión limitan los intentos por IP.

El cierre de sesión elimina la cookie del navegador. Un JWT copiado previamente sigue siendo válido hasta su expiración: esta etapa no implementa revocación de tokens.

## Cómo levantarlo

```bash
npm install
npm run migration:run
npm run start:dev
```

La API queda disponible en:

```text
http://localhost:3000/api/v1
```

Health check:

```text
GET http://localhost:3000/api/v1/health
```

Para producción:

```bash
npm run build
npm run start:prod
```

## Migraciones

TypeORM CLI usa el `DataSource` compilado en `dist/database/data-source.js`. `synchronize` y `migrationsRun` están desactivados: el esquema se actualiza solo al ejecutar migraciones.

| Script                       | Uso                                                            | Descripción                                    |
| ---------------------------- | -------------------------------------------------------------- | ---------------------------------------------- |
| `npm run migration:create`   | `npm run migration:create -- src/database/migrations/Nombre`   | Crea un archivo de migración vacío             |
| `npm run migration:generate` | `npm run migration:generate -- src/database/migrations/Nombre` | Genera una migración a partir de las entidades |
| `npm run migration:run`      | `npm run migration:run`                                        | Ejecuta las migraciones pendientes             |
| `npm run migration:revert`   | `npm run migration:revert`                                     | Revierte la última migración aplicada          |
| `npm run migration:show`     | `npm run migration:show`                                       | Lista migraciones aplicadas y pendientes       |

La primera migración habilita la extensión `uuid-ossp`. La migración de `users` crea la tabla con `public_id` generado por `uuid_generate_v4()`.

## Scripts

| Script                 | Descripción                      |
| ---------------------- | -------------------------------- |
| `npm run start:dev`    | Arranca en modo watch            |
| `npm run start`        | Arranca una vez                  |
| `npm run start:prod`   | Ejecuta el build de `dist`       |
| `npm run build`        | Compila el proyecto              |
| `npm run lint`         | Ejecuta ESLint                   |
| `npm run format`       | Formatea con Prettier            |
| `npm run format:check` | Verifica el formato con Prettier |
| `npm run test`         | Tests unitarios                  |
| `npm run test:e2e`     | Tests e2e contra `rentio_test`   |

## Pruebas e2e

Las pruebas e2e usan una base aislada. No deben ejecutarse contra la base de desarrollo `rentio`.

Creá la base una sola vez y aplicá las migraciones:

```bash
createdb -U postgres rentio_test
```

En Windows, si `createdb` no está en el PATH:

```sql
CREATE DATABASE rentio_test;
```

Después, desde `backend`:

```bash
# PowerShell
$env:DATABASE_NAME='rentio_test'; npm run migration:run

# macOS o Linux
DATABASE_NAME=rentio_test npm run migration:run

npm run test:e2e
```

Si existe `.env.test`, `DATABASE_NAME` de ese archivo reemplaza el valor de `.env` solo durante `npm run test:e2e`. El archivo de ejemplo es `.env.test.example`.

## Estructura

```text
src/
  main.ts
  app.module.ts
  app.setup.ts
  app.controller.ts
  app.service.ts
  config/
  database/
    data-source.ts
    migrations/
  common/filters/
  health/
  users/
  auth/
  categories/
  products/
test/
  app.e2e-spec.ts
  auth.e2e-spec.ts
```
