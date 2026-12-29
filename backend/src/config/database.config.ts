import { join } from 'node:path';
import type { DataSourceOptions } from 'typeorm';

function requiredEnv(name: string): string {
  const value = process.env[name];

  if (!value || value.trim() === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value.trim();
}

function isTypeScriptRuntime(): boolean {
  return import.meta.filename.endsWith('.ts');
}

export function createTypeOrmOptions(): DataSourceOptions {
  const extension = isTypeScriptRuntime() ? 'ts' : 'js';
  const rootDir = join(import.meta.dirname, '..');

  return {
    type: 'postgres',
    host: requiredEnv('DATABASE_HOST'),
    port: Number(process.env.DATABASE_PORT ?? 5432),
    username: requiredEnv('DATABASE_USER'),
    password: requiredEnv('DATABASE_PASSWORD'),
    database: requiredEnv('DATABASE_NAME'),
    synchronize: false,
    migrationsRun: false,
    entities: [join(rootDir, '**', `*.entity.${extension}`)],
    migrations: [join(rootDir, 'database', 'migrations', `*.${extension}`)],
  };
}
