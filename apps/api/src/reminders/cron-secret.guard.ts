import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

import { ErrorCode } from '@ev/shared';
import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';

import { DomainError } from '../common/errors/domain-error';
import { REMINDERS_CONFIG, type RemindersConfig } from './reminders.tokens';

export const CRON_SECRET_HEADER = 'x-cron-secret';

/** A call to an internal endpoint without the right `X-Cron-Secret`. */
export class InvalidCronSecretError extends DomainError {
  readonly code = ErrorCode.UNAUTHENTICATED;

  constructor() {
    super('A valid X-Cron-Secret header is required.');
  }
}

/**
 * Lets through only calls with the `X-Cron-Secret` of the environment (D-192): the scheduled job
 * has no account. With no secret configured, nothing gets through.
 */
@Injectable()
export class CronSecretGuard implements CanActivate {
  constructor(@Inject(REMINDERS_CONFIG) private readonly config: RemindersConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const header = context.switchToHttp().getRequest<IncomingMessage>().headers[CRON_SECRET_HEADER];
    const expected = this.config.cronSecret;
    if (expected === undefined || typeof header !== 'string' || !sameSecret(header, expected)) {
      throw new InvalidCronSecretError();
    }
    return true;
  }
}

// Comparing digests of equal length in constant time does not reveal how much of a guess matched.
function sameSecret(given: string, expected: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}
