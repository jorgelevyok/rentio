# Rentio — Backend

API de Rentio, construida con Node.js, NestJS y TypeScript.

La documentación general está en [`../README.md`](../README.md). El frontend está en [`../frontend`](../frontend).

## Tecnologías

- Node.js
- NestJS 12
- TypeScript en modo estricto
- ESLint y Prettier
- Vitest

## Requisitos

- Node.js 20 o superior
- npm

## Configuración

Copiá el archivo de ejemplo:

```bash
copy .env.example .env
```

En macOS o Linux, usá `cp .env.example .env`.

| Variable   | Descripción          | Valor de ejemplo |
| ---------- | -------------------- | ---------------- |
| `NODE_ENV` | Entorno de ejecución | `development`    |
| `PORT`     | Puerto HTTP          | `3000`           |

Los scripts `start`, `start:dev` y `start:debug` cargan `.env` con `--env-file`. `start:prod` usa las variables del entorno del proceso.

## Cómo levantarlo

```bash
npm install
npm run start:dev
```

La API queda disponible en:

```text
http://localhost:3000
```

Para producción:

```bash
npm run build
npm run start:prod
```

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
  app.controller.ts
  app.service.ts
  app.controller.spec.ts
test/
  app.e2e-spec.ts
```
