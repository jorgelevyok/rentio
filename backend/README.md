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

| Variable            | Descripción                             | Valor de ejemplo        |
| ------------------- | --------------------------------------- | ----------------------- |
| `NODE_ENV`          | Entorno de ejecución                    | `development`           |
| `PORT`              | Puerto HTTP                             | `3000`                  |
| `CORS_ORIGIN`       | Orígenes permitidos, separados por coma | `http://localhost:5173` |
| `DATABASE_HOST`     | Host de PostgreSQL                      | `localhost`             |
| `DATABASE_PORT`     | Puerto de PostgreSQL                    | `5432`                  |
| `DATABASE_USER`     | Usuario de PostgreSQL                   | `postgres`              |
| `DATABASE_PASSWORD` | Contraseña de PostgreSQL                | `change-me`             |
| `DATABASE_NAME`     | Nombre de la base                       | `rentio`                |

Los scripts `start`, `start:dev` y `start:debug` cargan `.env` con `--env-file`. ConfigModule también lee `.env` y valida las variables obligatorias al arrancar.

La API usa el prefijo global `/api/v1`. CORS queda habilitado con `credentials: true` para el futuro uso de cookies.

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

La primera migración habilita la extensión `uuid-ossp`. En etapas posteriores, las entidades principales usarán un `id` numérico interno y un `public_id` UUID generado con `uuid_generate_v4()`.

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
| `npm run test:e2e`     | Tests e2e                        |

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
test/
  app.e2e-spec.ts
```
