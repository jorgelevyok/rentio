const NODE_ENVS = ['development', 'test', 'production'] as const;

type NodeEnv = (typeof NODE_ENVS)[number];

export interface EnvConfig {
  NODE_ENV: NodeEnv;
  PORT: number;
  CORS_ORIGIN: string;
  DATABASE_HOST: string;
  DATABASE_PORT: number;
  DATABASE_USER: string;
  DATABASE_PASSWORD: string;
  DATABASE_NAME: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  AUTH_RATE_LIMIT: number;
  AUTH_RATE_TTL_MS: number;
}

function readRequiredString(
  config: Record<string, unknown>,
  key: string,
): string {
  const value = config[key];

  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value.trim();
}

function readPort(
  config: Record<string, unknown>,
  key: string,
  fallback: number,
): number {
  const raw = config[key];
  const value =
    raw === undefined || raw === ''
      ? fallback
      : typeof raw === 'number'
        ? raw
        : Number(raw);

  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`Invalid environment variable: ${key}`);
  }

  return value;
}

function readDuration(config: Record<string, unknown>, key: string): string {
  const value = readRequiredString(config, key);

  if (!/^\d+(ms|s|m|h|d)$/.test(value)) {
    throw new Error(`Invalid environment variable: ${key}`);
  }

  return value;
}

function readJwtSecret(config: Record<string, unknown>): string {
  const value = readRequiredString(config, 'JWT_SECRET');

  if (Buffer.byteLength(value, 'utf8') < 32) {
    throw new Error('JWT_SECRET must be at least 32 bytes');
  }

  return value;
}

function readNodeEnv(config: Record<string, unknown>): NodeEnv {
  const value = config.NODE_ENV;

  if (value === undefined || value === '') {
    return 'development';
  }

  if (typeof value === 'string' && NODE_ENVS.includes(value as NodeEnv)) {
    return value as NodeEnv;
  }

  throw new Error('Invalid environment variable: NODE_ENV');
}

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  return {
    NODE_ENV: readNodeEnv(config),
    PORT: readPort(config, 'PORT', 3000),
    CORS_ORIGIN: readRequiredString(config, 'CORS_ORIGIN'),
    DATABASE_HOST: readRequiredString(config, 'DATABASE_HOST'),
    DATABASE_PORT: readPort(config, 'DATABASE_PORT', 5432),
    DATABASE_USER: readRequiredString(config, 'DATABASE_USER'),
    DATABASE_PASSWORD: readRequiredString(config, 'DATABASE_PASSWORD'),
    DATABASE_NAME: readRequiredString(config, 'DATABASE_NAME'),
    JWT_SECRET: readJwtSecret(config),
    JWT_EXPIRES_IN: readDuration(config, 'JWT_EXPIRES_IN'),
    AUTH_RATE_LIMIT: readPort(config, 'AUTH_RATE_LIMIT', 10),
    AUTH_RATE_TTL_MS: readPort(config, 'AUTH_RATE_TTL_MS', 60_000),
  };
}
