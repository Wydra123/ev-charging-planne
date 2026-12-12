import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, inArray, isNull, lt, sql } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { reservations, users } from '../database/schema';

/** Database access of the no-show job (D-198). */
@Injectable()
export class NoShowsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /**
   * Marks ACTIVE reservations without a confirmed arrival that start in `[from, before)` as
   * NO_SHOW, which frees their chargers (the overlap constraint covers ACTIVE only). One UPDATE, so
   * a check-in at the same moment either lands first or finds the reservation marked.
   * @returns the users whose reservations were marked, once per reservation.
   */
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

  /** The starts of the users' no-shows since `since`, by user; the demo account is left out. */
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
                // Shared by every visitor: one visitor's no-shows must not lock out the next.
                eq(users.isDemo, false),
              ),
            );
    const byUser = new Map<string, Date[]>();
    for (const { userId, start } of rows) {
      byUser.set(userId, [...(byUser.get(userId) ?? []), start]);
    }
    return byUser;
  }

  /** Blocks the user's new reservations until `until`, keeping a later block already set. */
  async blockUntil(userId: string, until: Date): Promise<void> {
    await this.db
      .update(users)
      .set({
        reservationsBlockedUntil: sql`GREATEST(COALESCE(${users.reservationsBlockedUntil}, ${until}), ${until})`,
      })
      .where(eq(users.id, userId));
  }
}
