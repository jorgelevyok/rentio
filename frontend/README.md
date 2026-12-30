# Rentio — Frontend

Interfaz web de Rentio, construida con React, Vite y TypeScript.

La documentación general está en [`../README.md`](../README.md). El backend está en [`../backend`](../backend).

## Tecnologías

- React 19
- Vite 8
- React Router
- React Hook Form y Zod
- CSS Modules
- Inter y Lucide React
- TypeScript en modo estricto
- ESLint, Prettier y Vitest

## Requisitos

- Node.js 20 o superior
- npm
- La API del backend en ejecución

## Configuración

Copiá el archivo de ejemplo:

```bash
copy .env.example .env
```

En macOS o Linux, usá `cp .env.example .env`.

| Variable       | Descripción                                       | Valor de ejemplo               |
| -------------- | ------------------------------------------------- | ------------------------------ |
| `VITE_API_URL` | URL base de la API, incluido el prefijo `/api/v1` | `http://localhost:3000/api/v1` |

Vite lee esta variable al arrancar. Si la cambiás, reiniciá el servidor de desarrollo.

El cliente HTTP centralizado está en `src/api/client.ts`. Usa `fetch`, envía cookies con `credentials: 'include'`, agrega el encabezado `X-Rentio-CSRF: 1` en las operaciones que modifican datos y admite cancelación mediante `AbortSignal`.

La sesión se recupera con `GET /auth/me`. El token no se guarda en `localStorage` ni en `sessionStorage`.

Rutas:

- `/login`
- `/register`
- `/dashboard` (privada)
- `/categories` (privada)
- `/products` (privada)
- `/calculator` (privada)
- `/pricing` (privada)
- `/history` (privada)

Las fechas del historial se muestran en `America/Argentina/Buenos_Aires`. Los gráficos diarios del dashboard agrupan las modificaciones por día UTC, que es la zona usada para almacenar y consultar `price_history`.

## Cómo levantarlo

```bash
npm install
npm run dev
```

La app queda en:

```text
http://localhost:5173
```

Para generar y previsualizar el build de producción:

```bash
npm run build
npm run preview
```

## Scripts

| Script                 | Descripción                                    |
| ---------------------- | ---------------------------------------------- |
| `npm run dev`          | Servidor de desarrollo                         |
| `npm run build`        | Compila TypeScript y genera el build en `dist` |
| `npm run preview`      | Sirve el build localmente                      |
| `npm run lint`         | Ejecuta ESLint                                 |
| `npm run test`         | Ejecuta las pruebas del frontend               |
| `npm run format`       | Formatea con Prettier                          |
| `npm run format:check` | Verifica el formato con Prettier               |

## Estructura

```text
src/
  main.tsx
  App.tsx
  index.css
  vite-env.d.ts
  api/
  auth/
  brand/
  components/
  layout/
  lib/
  pages/
  styles/
```
