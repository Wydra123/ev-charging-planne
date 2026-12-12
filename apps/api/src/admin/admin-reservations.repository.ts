import type { AdminReservation } from '@ev/shared';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, gt, gte, lt, type SQL } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { chargers, reservations, users } from '../database/schema';
import type { ConflictingRange } from '../reservations/slot-taken.error';

/** A reservation with its charger and client, as the admin panel lists it. */
export interface AdminReservationRow {
  reservation: typeof reservations.$inferSelect;
  charger: AdminReservation['charger'];
  user: AdminReservation['user'];
}

/** Database access for the reservations of the admin panel (D-206). */
@Injectable()
export class AdminReservationsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** Reservations starting from `since` on, the latest start first. */
  findStartingSince(since: Date): Promise<AdminReservationRow[]> {
    return this.select(gte(reservations.startAt, since)).orderBy(
      desc(reservations.startAt),
      desc(reservations.createdAt),
    );
  }

  async findById(id: string): Promise<AdminReservationRow | undefined> {
    const [row] = await this.select(eq(reservations.id, id));
    return row;
  }

  /**
   * Turns a no-show back into an ACTIVE reservation whose arrival an admin confirmed at `at`. One
   * conditional UPDATE, so it changes nothing that stopped being a no-show. Fails with `23P01` when
   * the charger, freed by the no-show, was booked by someone else for that time.
   * @returns whether the reservation changed.
   */
  async markAttended(id: string, at: Date): Promise<boolean> {
    const changed = await this.db
      .update(reservations)
      .set({ status: 'ACTIVE', checkedInAt: at, checkInMethod: 'ADMIN' })
      .where(and(eq(reservations.id, id), eq(reservations.status, 'NO_SHOW')))
      .returning({ id: reservations.id });
    return changed.length > 0;
  }

  /**
   * Cancels an ACTIVE reservation that has not started yet, on behalf of an admin (D-207). One
   * conditional UPDATE, like the client's own cancel.
   * @returns whether the reservation was cancelled.
   */
  async cancel(id: string, now: Date): Promise<boolean> {
    const cancelled = await this.db
      .update(reservations)
      .set({ status: 'CANCELLED', cancelledAt: now, cancelledBy: 'ADMIN' })
      .where(
        and(
          eq(reservations.id, id),
          eq(reservations.status, 'ACTIVE'),
          gt(reservations.startAt, now),
        ),
      )
      .returning({ id: reservations.id });
    return cancelled.length > 0;
  }

  /** The earliest ACTIVE reservation of the charger overlapping `[start, end)`. */
  async findActiveOverlap(
    chargerId: string,
    start: Date,
    end: Date,
  ): Promise<ConflictingRange | undefined> {
    const [conflict] = await this.db
      .select({ start: reservations.startAt, end: reservations.endAt })
      .from(reservations)
      .where(
        and(
          eq(reservations.chargerId, chargerId),
          eq(reservations.status, 'ACTIVE'),
          lt(reservations.startAt, end),
          gt(reservations.endAt, start),
        ),
      )
      .orderBy(asc(reservations.startAt))
      .limit(1);
    return conflict;
  }

  /** The starts of the user's no-shows since `since` (D-198). */
  async findNoShowStarts(userId: string, since: Date): Promise<Date[]> {
    const rows = await this.db
      .select({ start: reservations.startAt })
      .from(reservations)
      .where(
        and(
          eq(reservations.userId, userId),
          eq(reservations.status, 'NO_SHOW'),
          gte(reservations.startAt, since),
        ),
      );
    return rows.map((row) => row.start);
  }

  /**
   * Lifts the user's block after no-shows (D-198), if it is still on at `now`.
   * @returns whether a block was lifted.
   */
  async unblockReservations(userId: string, now: Date): Promise<boolean> {
    const changed = await this.db
      .update(users)
      .set({ reservationsBlockedUntil: null })
      .where(and(eq(users.id, userId), gt(users.reservationsBlockedUntil, now)))
      .returning({ id: users.id });
    return changed.length > 0;
  }

  private select(where: SQL) {
    return this.db
      .select({
        reservation: reservations,
        charger: { id: chargers.id, code: chargers.code, name: chargers.name, city: chargers.city },
        user: {
          id: users.id,
          email: users.email,
          firstName: users.firstName,
          lastName: users.lastName,
        },
      })
      .from(reservations)
      .innerJoin(chargers, eq(reservations.chargerId, chargers.id))
      .innerJoin(users, eq(reservations.userId, users.id))
      .where(where)
      .$dynamic();
  }
}
