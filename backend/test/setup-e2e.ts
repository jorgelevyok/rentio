import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function loadEnvFileIfPresent(filename: string): void {
  const envPath = resolve(process.cwd(), filename);

  if (existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }
}

function readEnvFileValue(filename: string, key: string): string | undefined {
  const envPath = resolve(process.cwd(), filename);

  if (!existsSync(envPath)) {
    return undefined;
  }

  const line = readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(`${key}=`));

  if (!line) {
    return undefined;
  }

  return line.slice(key.length + 1).trim();
}

loadEnvFileIfPresent('.env');

process.env.DATABASE_NAME =
  readEnvFileValue('.env.test', 'DATABASE_NAME') ?? 'rentio_test';

if (
  process.env.DATABASE_NAME === 'rentio' ||
  !process.env.DATABASE_NAME.toLowerCase().includes('test')
) {
  throw new Error(
    `Las pruebas e2e requieren una base aislada cuyo nombre contenga "test". DATABASE_NAME actual: ${process.env.DATABASE_NAME}`,
  );
}
