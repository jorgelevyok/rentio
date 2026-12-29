# Rentio — Frontend

Interfaz web de Rentio, construida con React, Vite y TypeScript.

La documentación general está en [`../README.md`](../README.md). El backend está en [`../backend`](../backend).

## Tecnologías

- React 19
- Vite 8
- TypeScript en modo estricto
- ESLint y Prettier

## Requisitos

- Node.js 20 o superior
- npm

## Configuración

Copiá el archivo de ejemplo:

```bash
copy .env.example .env
```

En macOS o Linux, usá `cp .env.example .env`.

| Variable       | Descripción        | Valor de ejemplo        |
| -------------- | ------------------ | ----------------------- |
| `VITE_API_URL` | URL base de la API | `http://localhost:3000` |

Vite lee esta variable al arrancar. Si la cambiás, reiniciá el servidor de desarrollo.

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
| `npm run format`       | Formatea con Prettier                          |
| `npm run format:check` | Verifica el formato con Prettier               |

## Estructura

```text
src/
  main.tsx
  App.tsx
  index.css
  vite-env.d.ts
```
