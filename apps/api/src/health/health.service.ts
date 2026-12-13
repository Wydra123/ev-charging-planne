import type { HealthResponse } from '@ev/shared';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { sql } from 'drizzle-orm';

import { APP_VERSION } from '../common/app-version';
import { DRIZZLE, type Database } from '../database/database.tokens';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async check(): Promise<HealthResponse> {
    const db = await this.checkDatabase();
    return { status: db === 'ok' ? 'ok' : 'degraded', db, version: APP_VERSION };
  }

  private async checkDatabase(): Promise<HealthResponse['db']> {
    try {
      await this.db.execute(sql`select 1`);
      return 'ok';
    } catch (error) {
      this.logger.warn(`Database check failed: ${describeError(error)}`);
      return 'error';
    }
  }
}

function describeError(error: unknown): string {
  const reason = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  if (!(reason instanceof Error)) {
    return String(reason);
  }
  const code = 'code' in reason && typeof reason.code === 'string' ? reason.code : undefined;
  return [code, reason.message].filter(Boolean).join(': ') || reason.name;
}
