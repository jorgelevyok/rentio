# Rentio

Rentio es una aplicación fullstack. El repositorio está dividido en dos proyectos independientes:

| Carpeta | Rol |
| --- | --- |
| [`frontend`](./frontend) | Interfaz web con React, Vite y TypeScript. |
| [`backend`](./backend) | API REST con Node.js, NestJS, TypeScript, TypeORM y PostgreSQL. |

Cada proyecto tiene sus propias dependencias, scripts y variables de entorno. No hay un `package.json` en la raíz.

## Requisitos

- Node.js 20 o superior
- npm
- PostgreSQL en ejecución

## Configuración

Copiá los archivos de ejemplo y ajustá los valores si hace falta:

```bash
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
```

En macOS o Linux, usá `cp`.

La base local esperada se llama `rentio`. Completá usuario y contraseña de PostgreSQL en `backend/.env`. Definí también `JWT_SECRET` y `JWT_EXPIRES_IN`. El frontend debe usar `http://localhost:5173` y la API `http://localhost:3000` para que la cookie de sesión funcione en desarrollo.

## Cómo levantarlo

### Backend

```bash
cd backend
npm install
npm run migration:run
npm run start:dev
```

La API queda en:

```text
http://localhost:3000/api/v1
```

### Frontend

En otra terminal:

```bash
cd frontend
npm install
npm run dev
```

La interfaz queda en:

```text
http://localhost:5173
```

## Documentación por parte

- [Backend](./backend/README.md): variables de entorno, migraciones, scripts y estructura.
- [Frontend](./frontend/README.md): variables de entorno, cliente HTTP, scripts y estructura.
