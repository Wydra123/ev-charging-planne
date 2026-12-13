import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

import { ErrorCode } from '@ev/shared';
import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';

import { DomainError } from '../common/errors/domain-error';
import { REMINDERS_CONFIG, type RemindersConfig } from './reminders.tokens';

export const CRON_SECRET_HEADER = 'x-cron-secret';

export class InvalidCronSecretError extends DomainError {
  readonly code = ErrorCode.UNAUTHENTICATED;

  constructor() {
    super('A valid X-Cron-Secret header is required.');
  }
}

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

function sameSecret(given: string, expected: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}
