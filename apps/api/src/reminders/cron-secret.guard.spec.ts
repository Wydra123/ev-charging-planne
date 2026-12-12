import type { ExecutionContext } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { CronSecretGuard, InvalidCronSecretError } from './cron-secret.guard';

const SECRET = 'a-secret-of-the-job-0123456789';

/** A request with the given headers, as the guard sees it. */
function contextWith(headers: Record<string, string>): ExecutionContext {
  const context: Pick<ExecutionContext, 'switchToHttp'> = {
    switchToHttp: () => ({
      getRequest: <T>() => ({ headers }) as T,
      getResponse: <T>() => ({}) as T,
      getNext: <T>() => ({}) as T,
    }),
  };
  return context as ExecutionContext;
}

describe('CronSecretGuard', () => {
  const guard = new CronSecretGuard({ cronSecret: SECRET, appUrl: 'https://ev.example.com' });

  it('lets the job through with the secret', () => {
    expect(guard.canActivate(contextWith({ 'x-cron-secret': SECRET }))).toBe(true);
  });

  it('refuses a call without the secret or with another one', () => {
    expect(() => guard.canActivate(contextWith({}))).toThrow(InvalidCronSecretError);
    expect(() => guard.canActivate(contextWith({ 'x-cron-secret': `${SECRET}x` }))).toThrow(
      InvalidCronSecretError,
    );
  });

  it('refuses every call when no secret is configured', () => {
    const unconfigured = new CronSecretGuard({ cronSecret: undefined, appUrl: '' });

    expect(() => unconfigured.canActivate(contextWith({ 'x-cron-secret': '' }))).toThrow(
      InvalidCronSecretError,
    );
  });
});
