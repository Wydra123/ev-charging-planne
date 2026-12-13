import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, gt, isNull, max, type SQL, sql } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { reservations, sessions, users } from '../database/schema';

export interface AdminUserRow {
  id: string;
  email: string;
  firstName: string;
  lastName: string | null;
  role: typeof users.$inferSelect.role;
  isDemo: boolean;
  createdAt: Date;
  reservationsBlockedUntil: Date | null;
  blockedAt: Date | null;
  reservations: number;
  noShows: number;
  lastReservationAt: Date | null;
  lastSessionAt: Date | null;
}

@Injectable()
export class AdminUsersRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  findAll(): Promise<AdminUserRow[]> {
    return this.select().orderBy(desc(users.createdAt), users.email);
  }

  async findById(id: string): Promise<AdminUserRow | undefined> {
    const [row] = await this.select(eq(users.id, id));
    return row;
  }

  async block(id: string, at: Date): Promise<number> {
    return this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ blockedAt: at })
        .where(and(eq(users.id, id), isNull(users.blockedAt)));
      await tx.delete(sessions).where(eq(sessions.userId, id));
      const cancelled = await tx
        .update(reservations)
        .set({ status: 'CANCELLED', cancelledAt: at, cancelledBy: 'ADMIN' })
        .where(
          and(
            eq(reservations.userId, id),
            eq(reservations.status, 'ACTIVE'),
            gt(reservations.startAt, at),
          ),
        )
        .returning({ id: reservations.id });
      return cancelled.length;
    });
  }

  async unblock(id: string): Promise<void> {
    await this.db
      .update(users)
      .set({ blockedAt: null, reservationsBlockedUntil: null })
      .where(eq(users.id, id));
  }

  private select(where?: SQL) {
    return this.db
      .select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        role: users.role,
        isDemo: users.isDemo,
        createdAt: users.createdAt,
        reservationsBlockedUntil: users.reservationsBlockedUntil,
        blockedAt: users.blockedAt,
        reservations: count(sql`CASE WHEN ${reservations.status} <> 'CANCELLED' THEN 1 END`),
        noShows: count(sql`CASE WHEN ${reservations.status} = 'NO_SHOW' THEN 1 END`),
        lastReservationAt: max(reservations.createdAt),
        lastSessionAt:
          sql<Date | null>`(SELECT max(${sessions.createdAt}) FROM ${sessions} WHERE ${sessions.userId} = ${users.id})`.mapWith(
            sessions.createdAt,
          ),
      })
      .from(users)
      .leftJoin(reservations, eq(reservations.userId, users.id))
      .where(where)
      .groupBy(users.id)
      .$dynamic();
  }
}
