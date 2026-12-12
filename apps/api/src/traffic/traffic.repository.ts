import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { apiTraffic } from '../database/schema';

export type HourTraffic = typeof apiTraffic.$inferSelect;

/** Database access for the hourly API traffic (D-204). */
@Injectable()
export class TrafficRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Adds the counts to their hours, creating the hours not there yet. */
  async add(hours: HourTraffic[]): Promise<void> {
    if (hours.length === 0) {
      return;
    }
    await this.db
      .insert(apiTraffic)
      .values(hours)
      .onConflictDoUpdate({
        target: apiTraffic.hour,
        set: {
          requests: sql`${apiTraffic.requests} + excluded.requests`,
          clientErrors: sql`${apiTraffic.clientErrors} + excluded.client_errors`,
          serverErrors: sql`${apiTraffic.serverErrors} + excluded.server_errors`,
          durationMs: sql`${apiTraffic.durationMs} + excluded.duration_ms`,
        },
      });
  }
}
