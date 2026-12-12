import {
  ADMIN_RESERVATIONS_DAYS,
  type AdminReservation,
  type Me,
  NO_SHOW_PERIOD_DAYS,
  reservationNumber,
} from '@ev/shared';
import { Injectable } from '@nestjs/common';

import { ActivityLog } from '../activity/activity-log';
import { Clock } from '../common/clock';
import { pgErrorCode, PG_EXCLUSION_VIOLATION } from '../database/pg-error';
import { blockAfterNoShows } from '../no-shows/domain/no-show';
import { ReservationNotFoundError } from '../reservations/reservation-not-found.error';
import { SlotTakenError } from '../reservations/slot-taken.error';
import {
  type AdminReservationRow,
  AdminReservationsRepository,
} from './admin-reservations.repository';
import { NotANoShowError } from './not-a-no-show.error';

const DAY_MS = 24 * 60 * 60 * 1000;

/** The reservations of the admin panel (D-206). */
@Injectable()
export class AdminReservationsService {
  constructor(
    private readonly repository: AdminReservationsRepository,
    private readonly activity: ActivityLog,
    private readonly clock: Clock,
  ) {}

  /** Every reservation from {@link ADMIN_RESERVATIONS_DAYS} days ago on, the latest start first. */
  async list(): Promise<AdminReservation[]> {
    const since = new Date(this.clock.now().getTime() - ADMIN_RESERVATIONS_DAYS * DAY_MS);
    const rows = await this.repository.findStartingSince(since);
    return rows.map(toAdminReservation);
  }

  /**
   * Corrects a no-show: the client was there after all (D-206). The reservation is ACTIVE again,
   * its arrival confirmed by the admin, and it no longer counts towards the no-show limit — a block
   * it caused is lifted.
   *
   * @throws ReservationNotFoundError when no reservation has this id.
   * @throws NotANoShowError when the reservation is not a no-show.
   * @throws SlotTakenError when someone else booked the freed charger for that time.
   */
  async markAttended(admin: Me, id: string): Promise<AdminReservation> {
    const now = this.clock.now();
    const found = await this.repository.findById(id);
    if (!found) {
      throw new ReservationNotFoundError(id);
    }
    const { reservation } = found;
    let changed: boolean;
    try {
      changed = await this.repository.markAttended(id, now);
    } catch (error) {
      if (pgErrorCode(error) === PG_EXCLUSION_VIOLATION) {
        throw new SlotTakenError(
          await this.repository.findActiveOverlap(
            reservation.chargerId,
            reservation.startAt,
            reservation.endAt,
          ),
        );
      }
      throw error;
    }
    if (!changed) {
      // Read again: the status may have changed since the first read.
      const current = await this.repository.findById(id);
      throw new NotANoShowError(current?.reservation.status ?? reservation.status);
    }

    const since = new Date(now.getTime() - NO_SHOW_PERIOD_DAYS * DAY_MS);
    const starts = await this.repository.findNoShowStarts(reservation.userId, since);
    const unblocked =
      blockAfterNoShows(starts, now) === null &&
      (await this.repository.unblockReservations(reservation.userId, now));
    await this.activity.record({
      source: 'ADMIN',
      action: 'admin.attended',
      actor: admin.email,
      details: {
        reservation: reservationNumber(id),
        user: found.user.email,
        charger: found.charger.code,
        unblocked,
      },
    });

    const updated = await this.repository.findById(id);
    if (!updated) {
      throw new ReservationNotFoundError(id);
    }
    return toAdminReservation(updated);
  }
}

function toAdminReservation({ reservation, charger, user }: AdminReservationRow): AdminReservation {
  return {
    id: reservation.id,
    charger,
    user,
    start: reservation.startAt.toISOString(),
    end: reservation.endAt.toISOString(),
    status: reservation.status,
    createdAt: reservation.createdAt.toISOString(),
    cancelledAt: reservation.cancelledAt?.toISOString() ?? null,
    cancelledBy: reservation.cancelledBy,
    checkedInAt: reservation.checkedInAt?.toISOString() ?? null,
    checkInMethod: reservation.checkInMethod,
  };
}
