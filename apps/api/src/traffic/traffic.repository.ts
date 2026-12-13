import { Inject, Injectable } from '@nestjs/common';
import { asc, gte, sql } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { apiTraffic } from '../database/schema';

export type HourTraffic = typeof apiTraffic.$inferSelect;

@Injectable()
export class TrafficRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  findSince(from: Date): Promise<HourTraffic[]> {
    return this.db
      .select()
      .from(apiTraffic)
      .where(gte(apiTraffic.hour, from))
      .orderBy(asc(apiTraffic.hour));
  }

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
