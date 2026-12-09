import { describe, expect, it } from 'vitest';

import { InvalidConfigError, parseEnv } from './app-config';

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
});
