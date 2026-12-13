import type { CheckInMethod, Reservation } from '@ev/shared';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gt, isNull, lt, sql } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { chargers, reservations, users } from '../database/schema';
import type { ConflictingRange } from './slot-taken.error';

export type ReservationRow = typeof reservations.$inferSelect;

export interface ReservationWithCharger {
  reservation: ReservationRow;
  charger: Reservation['charger'];
}

export interface CheckInTarget extends ReservationWithCharger {
  place: { lat: number; lng: number; codeSecret: string };
}

export interface Booker {
  email: string;
  firstName: string;
  isDemo: boolean;
  until: Date | null;
  blockedAt: Date | null;
}

export interface NewReservation {
  chargerId: string;
  userId: string;
  start: Date;
  end: Date;
  createdAt: Date;
  remindAt: Date | null;
}

@Injectable()
export class ReservationsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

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
    if (!row) {
      throw new Error('Insert returned no row');
    }
    return row;
  }

  async findRemindLead(userId: string): Promise<number | null> {
    const [row] = await this.db
      .select({ remindLeadMin: users.remindLeadMin })
      .from(users)
      .where(eq(users.id, userId));
    return row?.remindLeadMin ?? null;
  }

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

  async addCodeFailure(id: string): Promise<number> {
    const [row] = await this.db
      .update(reservations)
      .set({ checkInFailures: sql`${reservations.checkInFailures} + 1` })
      .where(eq(reservations.id, id))
      .returning({ failures: reservations.checkInFailures });
    return row?.failures ?? 0;
  }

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

  async findOwn(id: string, userId: string): Promise<ReservationRow | undefined> {
    const [row] = await this.db
      .select()
      .from(reservations)
      .where(and(eq(reservations.id, id), eq(reservations.userId, userId)));
    return row;
  }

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
