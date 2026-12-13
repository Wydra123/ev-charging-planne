import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, inArray, isNull, lt, sql } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { reservations, users } from '../database/schema';

@Injectable()
export class NoShowsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async markNoShows(from: Date, before: Date): Promise<string[]> {
    const marked = await this.db
      .update(reservations)
      .set({ status: 'NO_SHOW' })
      .where(
        and(
          eq(reservations.status, 'ACTIVE'),
          isNull(reservations.checkedInAt),
          gte(reservations.startAt, from),
          lt(reservations.startAt, before),
        ),
      )
      .returning({ userId: reservations.userId });
    return marked.map((row) => row.userId);
  }

  async findRecentNoShows(userIds: readonly string[], since: Date): Promise<Map<string, Date[]>> {
    const rows =
      userIds.length === 0
        ? []
        : await this.db
            .select({ userId: reservations.userId, start: reservations.startAt })
            .from(reservations)
            .innerJoin(users, eq(reservations.userId, users.id))
            .where(
              and(
                inArray(reservations.userId, [...userIds]),
                eq(reservations.status, 'NO_SHOW'),
                gte(reservations.startAt, since),
                eq(users.isDemo, false),
              ),
            );
    const byUser = new Map<string, Date[]>();
    for (const { userId, start } of rows) {
      byUser.set(userId, [...(byUser.get(userId) ?? []), start]);
    }
    return byUser;
  }

  async blockUntil(userId: string, until: Date): Promise<void> {
    await this.db
      .update(users)
      .set({
        reservationsBlockedUntil: sql`GREATEST(COALESCE(${users.reservationsBlockedUntil}, ${until}), ${until})`,
      })
      .where(eq(users.id, userId));
  }
}
