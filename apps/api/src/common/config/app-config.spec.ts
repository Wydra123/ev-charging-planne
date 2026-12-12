import { describe, expect, it } from 'vitest';

import { DEFAULT_MAIL_FROM, InvalidConfigError, parseEnv } from './app-config';

const validEnv = {
  DATABASE_URL: 'postgres://ev:ev@localhost:5432/ev',
  CORS_ORIGIN: 'http://localhost:5173',
};

describe('parseEnv', () => {
  it('rejects a missing DATABASE_URL', () => {
    const { DATABASE_URL: _omitted, ...env } = validEnv;

    expect(() => parseEnv(env)).toThrow(InvalidConfigError);
    expect(() => parseEnv(env)).toThrow(/DATABASE_URL/);
  });

  it('rejects a non-postgres DATABASE_URL', () => {
    expect(() => parseEnv({ ...validEnv, DATABASE_URL: 'mysql://localhost/ev' })).toThrow(
      /must be a postgres:\/\/ URL/,
    );
  });

  it('applies defaults for NODE_ENV and PORT', () => {
    const config = parseEnv(validEnv);

    expect(config.NODE_ENV).toBe('development');
    expect(config.PORT).toBe(3000);
  });

  it('splits CORS_ORIGIN into a list of origins', () => {
    const config = parseEnv({
      ...validEnv,
      CORS_ORIGIN: 'https://app.example.com, http://localhost:5173,',
    });

    expect(config.CORS_ORIGIN).toEqual(['https://app.example.com', 'http://localhost:5173']);
  });

  it('treats empty mail variables as not set', () => {
    const config = parseEnv({ ...validEnv, RESEND_API_KEY: '', MAIL_FROM: '' });

    expect(config.RESEND_API_KEY).toBeUndefined();
    expect(config.MAIL_FROM).toBe(DEFAULT_MAIL_FROM);
  });
});
