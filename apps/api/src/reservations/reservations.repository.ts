import type { CheckInMethod, Reservation } from '@ev/shared';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gt, isNull, lt, sql } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { chargers, reservations, users } from '../database/schema';
import type { ConflictingRange } from './slot-taken.error';

export type ReservationRow = typeof reservations.$inferSelect;

/** A reservation with the summary of its charger, as listed to its owner. */
export interface ReservationWithCharger {
  reservation: ReservationRow;
  charger: Reservation['charger'];
}

/** A reservation of its owner with what confirming arrival needs of its charger (D-149). */
export interface CheckInTarget extends ReservationWithCharger {
  place: { lat: number; lng: number; codeSecret: string };
}

/** Who books: their blocks of new reservations and what the booking e-mail needs (D-225). */
export interface Booker {
  email: string;
  firstName: string;
  isDemo: boolean;
  /** Blocked after no-shows until then (D-198). */
  until: Date | null;
  /** Blocked by an admin since then (D-209). */
  blockedAt: Date | null;
}

export interface NewReservation {
  chargerId: string;
  userId: string;
  start: Date;
  end: Date;
  createdAt: Date;
  /** When its reminder is due, or `null` for none (D-190). */
  remindAt: Date | null;
}

@Injectable()
export class ReservationsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /**
   * Saves an ACTIVE reservation. Fails with `23P01` when it overlaps another ACTIVE reservation of
   * the same charger: the database decides, so concurrent requests cannot both succeed (D-22).
   */
  async insert(reservation: NewReservation): Promise<ReservationRow> {
    const [row] = await this.db
      .insert(reservations)
      .values({
        chargerId: reservation.chargerId,
        userId: reservation.userId,
        startAt: reservation.start,
        endAt: reservation.end,
        createdAt: reservation.createdAt,
        remindAt: reservation.remindAt,
      })
      .returning();
    // INSERT … RETURNING of one row returns exactly one row or throws.
    if (!row) {
      throw new Error('Insert returned no row');
    }
    return row;
  }

  /**
   * How many minutes before the start the user wants reminders, or `null` when they turned them
   * off (also for an unknown user; creating the reservation then fails on the foreign key).
   */
  async findRemindLead(userId: string): Promise<number | null> {
    const [row] = await this.db
      .select({ remindLeadMin: users.remindLeadMin })
      .from(users)
      .where(eq(users.id, userId));
    return row?.remindLeadMin ?? null;
  }

  /** The account that books, with its blocks of new reservations. */
  async findBooker(userId: string): Promise<Booker | undefined> {
    const [row] = await this.db
      .select({
        email: users.email,
        firstName: users.firstName,
        isDemo: users.isDemo,
        until: users.reservationsBlockedUntil,
        blockedAt: users.blockedAt,
      })
      .from(users)
      .where(eq(users.id, userId));
    return row;
  }

  /**
   * All reservations of a user — upcoming, past and cancelled — by start, then by creation
   * (a cancelled and a new reservation can share a start).
   */
  findByUser(userId: string): Promise<ReservationWithCharger[]> {
    return this.db
      .select({
        reservation: reservations,
        charger: { id: chargers.id, code: chargers.code, name: chargers.name, city: chargers.city },
      })
      .from(reservations)
      .innerJoin(chargers, eq(reservations.chargerId, chargers.id))
      .where(eq(reservations.userId, userId))
      .orderBy(asc(reservations.startAt), asc(reservations.createdAt));
  }

  /**
   * Cancels an ACTIVE reservation of the user that has not started yet (D-23). One conditional
   * UPDATE, so a concurrent cancel or start cannot slip between a check and the write.
   * @returns whether a reservation was cancelled.
   */
  async cancel(id: string, userId: string, now: Date): Promise<boolean> {
    const cancelled = await this.db
      .update(reservations)
      .set({ status: 'CANCELLED', cancelledAt: now, cancelledBy: 'USER' })
      .where(
        and(
          eq(reservations.id, id),
          eq(reservations.userId, userId),
          eq(reservations.status, 'ACTIVE'),
          gt(reservations.startAt, now),
        ),
      )
      .returning({ id: reservations.id });
    return cancelled.length > 0;
  }

  /** A reservation of the user with its charger, or `undefined` for another user's or none. */
  async findOwnWithCharger(
    id: string,
    userId: string,
  ): Promise<ReservationWithCharger | undefined> {
    const [row] = await this.db
      .select({
        reservation: reservations,
        charger: { id: chargers.id, code: chargers.code, name: chargers.name, city: chargers.city },
      })
      .from(reservations)
      .innerJoin(chargers, eq(reservations.chargerId, chargers.id))
      .where(and(eq(reservations.id, id), eq(reservations.userId, userId)));
    return row;
  }

  /**
   * Sets the reminder time of the user's reservation (`null` turns it off), only while the
   * reservation has not started and its reminder has not gone out: one conditional UPDATE, so the
   * dispatch cannot send a reminder that is being turned off (D-193).
   * @returns whether the reservation changed.
   */
  async setRemindAt(
    id: string,
    userId: string,
    remindAt: Date | null,
    now: Date,
  ): Promise<boolean> {
    const changed = await this.db
      .update(reservations)
      .set({ remindAt })
      .where(
        and(
          eq(reservations.id, id),
          eq(reservations.userId, userId),
          isNull(reservations.reminderSentAt),
          gt(reservations.startAt, now),
        ),
      )
      .returning({ id: reservations.id });
    return changed.length > 0;
  }

  /** A reservation of the user with its charger's place and code secret, for confirming arrival. */
  async findCheckInTarget(id: string, userId: string): Promise<CheckInTarget | undefined> {
    const [row] = await this.db
      .select({
        reservation: reservations,
        charger: { id: chargers.id, code: chargers.code, name: chargers.name, city: chargers.city },
        place: { lat: chargers.lat, lng: chargers.lng, codeSecret: chargers.codeSecret },
      })
      .from(reservations)
      .innerJoin(chargers, eq(reservations.chargerId, chargers.id))
      .where(and(eq(reservations.id, id), eq(reservations.userId, userId)));
    return row;
  }

  /**
   * Counts a wrong charger code against the reservation, in one UPDATE, so parallel guesses are
   * all counted (D-197).
   * @returns the number of wrong codes so far.
   */
  async addCodeFailure(id: string): Promise<number> {
    const [row] = await this.db
      .update(reservations)
      .set({ checkInFailures: sql`${reservations.checkInFailures} + 1` })
      .where(eq(reservations.id, id))
      .returning({ failures: reservations.checkInFailures });
    return row?.failures ?? 0;
  }

  /**
   * Marks the user's ACTIVE reservation as arrived, unless it already is: one conditional UPDATE,
   * so two confirmations at once keep the first time.
   * @returns whether the reservation changed.
   */
  async checkIn(
    id: string,
    userId: string,
    at: Date,
    method: Exclude<CheckInMethod, 'ADMIN'>,
  ): Promise<boolean> {
    const changed = await this.db
      .update(reservations)
      .set({ checkedInAt: at, checkInMethod: method })
      .where(
        and(
          eq(reservations.id, id),
          eq(reservations.userId, userId),
          eq(reservations.status, 'ACTIVE'),
          isNull(reservations.checkedInAt),
        ),
      )
      .returning({ id: reservations.id });
    return changed.length > 0;
  }

  /** A reservation by id, only if it belongs to the user. */
  async findOwn(id: string, userId: string): Promise<ReservationRow | undefined> {
    const [row] = await this.db
      .select()
      .from(reservations)
      .where(and(eq(reservations.id, id), eq(reservations.userId, userId)));
    return row;
  }

  /**
   * ACTIVE reservations of the charger overlapping `[from, to)`, whole (not clipped), by start.
   * Only the time and whether it is `userId`'s own: nothing about other users (D-25).
   */
  async findBookings(
    chargerId: string,
    from: Date,
    to: Date,
    userId: string | undefined,
  ): Promise<{ start: Date; end: Date; mine: boolean }[]> {
    return this.db
      .select({
        start: reservations.startAt,
        end: reservations.endAt,
        mine:
          userId === undefined
            ? sql<boolean>`false`
            : sql<boolean>`${reservations.userId} = ${userId}`,
      })
      .from(reservations)
      .where(
        and(
          eq(reservations.chargerId, chargerId),
          eq(reservations.status, 'ACTIVE'),
          lt(reservations.startAt, to),
          gt(reservations.endAt, from),
        ),
      )
      .orderBy(asc(reservations.startAt));
  }

  /** The earliest ACTIVE reservation of the charger overlapping `[start, end)` (D-20). */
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
}
