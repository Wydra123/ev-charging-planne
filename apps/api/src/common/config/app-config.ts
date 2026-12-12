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

/** A variable left empty in a hosting panel means "not set", so its default applies. */
function emptyAsUnset<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => (value === '' ? undefined : value), schema);
}

/** Resend's shared test sender: works without an own domain, but delivers only to the account owner. */
export const DEFAULT_MAIL_FROM = 'EV Charging Planner <onboarding@resend.dev>';

export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: (issue) => (issue.input === undefined ? 'is required' : 'must be a postgres:// URL'),
  }),
  /** Comma-separated list in the environment, e.g. `https://app.example.com,http://localhost:5173`. */
  CORS_ORIGIN: OriginListSchema,
  /** Without it e-mails are only logged (D-191). */
  RESEND_API_KEY: emptyAsUnset(z.string().trim().min(1).optional()),
  MAIL_FROM: emptyAsUnset(z.string().trim().min(1).default(DEFAULT_MAIL_FROM)),
  /** The `X-Cron-Secret` of the scheduled jobs; without it their endpoints refuse every call (D-192). */
  CRON_SECRET: emptyAsUnset(z.string().trim().min(16, 'must be at least 16 characters').optional()),
  /** Origin of the web app for links in e-mails; defaults to the first `CORS_ORIGIN`. */
  APP_URL: emptyAsUnset(z.url().optional()),
});

export type AppConfig = z.infer<typeof EnvSchema>;

/** Injection token for the validated {@link AppConfig}. */
export const APP_CONFIG = Symbol('APP_CONFIG');

/** What the database needs; the CLI has only this, not the HTTP settings (D-140). */
export const DatabaseConfigSchema = EnvSchema.pick({ DATABASE_URL: true });

export type DatabaseConfig = z.infer<typeof DatabaseConfigSchema>;

/** Injection token for the validated {@link DatabaseConfig}. */
export const DATABASE_CONFIG = Symbol('DATABASE_CONFIG');

export class InvalidConfigError extends Error {
  override readonly name = 'InvalidConfigError';
}

/**
 * Validates environment variables and returns typed configuration.
 * Throws {@link InvalidConfigError} listing every invalid variable, so a misconfigured
 * deployment fails on startup instead of on the first request.
 */
export function parseEnv(source: Record<string, string | undefined>): AppConfig {
  return parseWith(EnvSchema, source);
}

/** Like {@link parseEnv}, for processes that only need the database (the CLI). */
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
