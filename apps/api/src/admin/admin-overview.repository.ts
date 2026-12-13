import { performance } from 'node:perf_hooks';

import type { AdminOverview } from '@ev/shared';
import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, gt, gte, lt, lte, ne, type SQL, sql } from 'drizzle-orm';
import { z } from 'zod';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { reservations } from '../database/schema';

const NumberRow = z.object({ value: z.coerce.number().int().nonnegative() });

@Injectable()
export class AdminOverviewRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async databaseStats(): Promise<AdminOverview['database']> {
    const started = performance.now();
    try {
      await this.db.execute(sql`select 1`);
    } catch {
      return { ok: false, pingMs: null, sizeBytes: null, connections: null, migrations: null };
    }
    const pingMs = Math.round(performance.now() - started);
    const [sizeBytes, connections, migrations] = await Promise.all([
      this.number(sql`select pg_database_size(current_database()) as value`),
      this.number(
        sql`select count(*) as value from pg_stat_activity where datname = current_database()`,
      ),
      this.number(sql`select count(*) as value from drizzle.__drizzle_migrations`),
    ]);
    return { ok: true, pingMs, sizeBytes, connections, migrations };
  }

  async reservationsStarting(
    start: Date,
    end: Date,
    now: Date,
  ): Promise<AdminOverview['reservationsToday']> {
    const [row] = await this.db
      .select({
        total: count(),
        ongoing: countWhere(
          and(
            eq(reservations.status, 'ACTIVE'),
            lte(reservations.startAt, now),
            gt(reservations.endAt, now),
          ),
        ),
        noShows: countWhere(eq(reservations.status, 'NO_SHOW')),
      })
      .from(reservations)
      .where(
        and(
          gte(reservations.startAt, start),
          lt(reservations.startAt, end),
          ne(reservations.status, 'CANCELLED'),
        ),
      );
    return row ?? { total: 0, ongoing: 0, noShows: 0 };
  }

  private async number(query: SQL): Promise<number | null> {
    try {
      const result = await this.db.execute(query);
      const parsed = NumberRow.safeParse(result.rows[0]);
      return parsed.success ? parsed.data.value : null;
    } catch {
      return null;
    }
  }
}

function countWhere(condition: SQL | undefined) {
  return sql<number>`count(*) filter (where ${condition})`.mapWith(Number);
}
