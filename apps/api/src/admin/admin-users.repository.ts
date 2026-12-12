import { Inject, Injectable } from '@nestjs/common';
import { count, desc, eq, max, sql } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { reservations, sessions, users } from '../database/schema';

/** An account with the counts the admin panel shows (D-208). */
export interface AdminUserRow {
  id: string;
  email: string;
  firstName: string;
  lastName: string | null;
  role: typeof users.$inferSelect.role;
  isDemo: boolean;
  createdAt: Date;
  reservationsBlockedUntil: Date | null;
  reservations: number;
  noShows: number;
  lastReservationAt: Date | null;
  lastSessionAt: Date | null;
}

/** Database access for the accounts of the admin panel (D-208). */
@Injectable()
export class AdminUsersRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Every account, the newest first. */
  findAll(): Promise<AdminUserRow[]> {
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
        reservations: count(sql`CASE WHEN ${reservations.status} <> 'CANCELLED' THEN 1 END`),
        noShows: count(sql`CASE WHEN ${reservations.status} = 'NO_SHOW' THEN 1 END`),
        lastReservationAt: max(reservations.createdAt),
        // A subquery, not a join: joining sessions too would multiply the reservation counts.
        lastSessionAt:
          sql<Date | null>`(SELECT max(${sessions.createdAt}) FROM ${sessions} WHERE ${sessions.userId} = ${users.id})`.mapWith(
            sessions.createdAt,
          ),
      })
      .from(users)
      .leftJoin(reservations, eq(reservations.userId, users.id))
      .groupBy(users.id)
      .orderBy(desc(users.createdAt), users.email);
  }
}
