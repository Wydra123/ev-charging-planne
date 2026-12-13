import { z } from 'zod';

const OriginListSchema = z
  .string({ error: 'is required' })
  .transform((value) =>
    value
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
  )
  .pipe(z.array(z.url()).min(1, 'at least one origin is required'));

function emptyAsUnset<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => (value === '' ? undefined : value), schema);
}

export const DEFAULT_MAIL_FROM = 'EV Charging Planner <onboarding@resend.dev>';

export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: (issue) => (issue.input === undefined ? 'is required' : 'must be a postgres:// URL'),
  }),
  CORS_ORIGIN: OriginListSchema,
  RESEND_API_KEY: emptyAsUnset(z.string().trim().min(1).optional()),
  MAIL_FROM: emptyAsUnset(z.string().trim().min(1).default(DEFAULT_MAIL_FROM)),
  CRON_SECRET: emptyAsUnset(z.string().trim().min(16, 'must be at least 16 characters').optional()),
  APP_URL: emptyAsUnset(z.url().optional()),
});

export type AppConfig = z.infer<typeof EnvSchema>;

export const APP_CONFIG = Symbol('APP_CONFIG');

export const DatabaseConfigSchema = EnvSchema.pick({ DATABASE_URL: true });

export type DatabaseConfig = z.infer<typeof DatabaseConfigSchema>;

export const DATABASE_CONFIG = Symbol('DATABASE_CONFIG');

export class InvalidConfigError extends Error {
  override readonly name = 'InvalidConfigError';
}

export function parseEnv(source: Record<string, string | undefined>): AppConfig {
  return parseWith(EnvSchema, source);
}

export function parseDatabaseEnv(source: Record<string, string | undefined>): DatabaseConfig {
  return parseWith(DatabaseConfigSchema, source);
}

function parseWith<T>(schema: z.ZodType<T>, source: Record<string, string | undefined>): T {
  const result = schema.safeParse(source);
  if (!result.success) {
    throw new InvalidConfigError(
      `Invalid environment configuration:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
