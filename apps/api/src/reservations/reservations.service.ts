import {
  DEFAULT_REMIND_LEAD_MIN,
  type BestWindowResponse,
  type Booking,
  type BookingsQuery,
  type CheckInRequest,
  type CreateReservationRequest,
  MAX_CHARGER_CODE_ATTEMPTS,
  type Reservation,
  reservationNumber,
} from '@ev/shared';
import { Inject, Injectable, Logger } from '@nestjs/common';

import { ChargersService } from '../chargers/chargers.service';
import { ActivityLog } from '../activity/activity-log';
import { Clock } from '../common/clock';
import { PG_EXCLUSION_VIOLATION, pgErrorCode } from '../database/pg-error';
import { WINDOW_HORIZON_HOURS } from '../energy/domain/best-window';
import { EnergyService } from '../energy/energy.service';
import { Mailer } from '../mail/mailer';
import { isChargerCode } from './domain/charger-code';
import { assertCheckInOpen, assertNearCharger } from './domain/check-in';
import {
  InvalidChargerCodeError,
  ReservationCancelledError,
  TooManyCodeAttemptsError,
} from './domain/check-in.errors';
import { remindAt } from './domain/remind-at';
import { validateReservation } from './domain/validate-reservation';
import { reservationBookedEmail } from './reservation-booked-email';
import { ReservationNotFoundError } from './reservation-not-found.error';
import { ReservationStartedError } from './reservation-started.error';
import { ReservationsBlockedError } from './reservations-blocked.error';
import {
  type Booker,
  ReservationsRepository,
  type ReservationRow,
} from './reservations.repository';
import { RESERVATIONS_CONFIG, type ReservationsConfig } from './reservations.tokens';
import { SlotTakenError } from './slot-taken.error';

const HOUR_MS = 60 * 60 * 1000;

@Injectable()
export class ReservationsService {
  private readonly logger = new Logger(ReservationsService.name);

  constructor(
    private readonly repository: ReservationsRepository,
    private readonly chargersService: ChargersService,
    private readonly energyService: EnergyService,
    private readonly clock: Clock,
    private readonly activity: ActivityLog,
    private readonly mailer: Mailer,
    @Inject(RESERVATIONS_CONFIG) private readonly config: ReservationsConfig,
  ) {}

  /**
   * Books a charger for `userId` (R-BE-4). Checks, in order: the booking rules (422, no database
   * access), a block after no-shows (403, D-198), the charger (404), and overlaps with other
   * reservations (409, decided by the database).
   */
  async create(userId: string, request: CreateReservationRequest): Promise<Reservation> {
    const now = this.clock.now();
    const { start, end } = validateReservation(
      { start: new Date(request.start), hours: request.hours },
      now,
    );
    const booker = await this.repository.findBooker(userId);
    if (booker?.blockedAt) {
      throw new ReservationsBlockedError(null);
    }
    if (booker?.until && booker.until > now) {
      throw new ReservationsBlockedError(booker.until);
    }
    const charger = await this.chargersService.get(request.chargerId);
    // Left out, the reminder is on, as the form's checkbox starts (D-193).
    const remind = request.remind ?? true;

    let reservation: Reservation;
    try {
      const row = await this.repository.insert({
        chargerId: charger.id,
        userId,
        start,
        end,
        createdAt: now,
        remindAt: remind ? await this.reminderTime(userId, start, now) : null,
      });
      reservation = toReservation(row, charger);
    } catch (error) {
      if (pgErrorCode(error) === PG_EXCLUSION_VIOLATION) {
        // The database, not the API, caught the overlap: the panel shows it as a DB event (D-203).
        await this.activity.record({
          source: 'DB',
          action: 'db.slotTaken',
          ok: false,
          details: { charger: charger.code },
        });
        throw new SlotTakenError(await this.repository.findActiveOverlap(charger.id, start, end));
      }
      throw error;
    }
    // The demo account's address is not real (D-146).
    if (booker && !booker.isDemo) {
      await this.emailBooked(booker, reservation);
    }
    return reservation;
  }

  /** All reservations of `userId`, upcoming, past and cancelled, ordered by start (R-BE-4). */
  async list(userId: string): Promise<Reservation[]> {
    const rows = await this.repository.findByUser(userId);
    return rows.map(({ reservation, charger }) => toReservation(reservation, charger));
  }

  /**
   * Busy time ranges of a charger within `[from, to)`, for the calendar (D-25). `mine` is true for
   * reservations of `userId`; for someone not signed in every range is someone else's.
   *
   * @throws ChargerNotFoundError when no charger has this id.
   */
  async listBookings(
    chargerId: string,
    query: BookingsQuery,
    userId: string | undefined,
  ): Promise<Booking[]> {
    const charger = await this.chargersService.get(chargerId);
    const rows = await this.repository.findBookings(
      charger.id,
      new Date(query.from),
      new Date(query.to),
      userId,
    );
    return rows.map(({ start, end, mine }) => ({
      start: start.toISOString(),
      end: end.toISOString(),
      mine,
    }));
  }

  /**
   * Cleanest window of `hours` in the next 48 hours when the charger is free: windows that overlap
   * its active reservations are skipped (D-182).
   *
   * @throws ChargerNotFoundError when no charger has this id.
   * @throws InsufficientDataError when no free window of `hours` fits the forecast.
   */
  async bestFreeWindow(chargerId: string, hours: number): Promise<BestWindowResponse> {
    const charger = await this.chargersService.get(chargerId);
    const now = this.clock.now();
    const horizonEnd = new Date(now.getTime() + WINDOW_HORIZON_HOURS * HOUR_MS);
    const busy = await this.repository.findBookings(charger.id, now, horizonEnd, undefined);
    return this.energyService.getBestWindow(hours, busy);
  }

  /**
   * Turns the reminder of a reservation of `userId` on or off (D-193). A reminder that has gone
   * out stays as it is, and so does one that is due too soon to be sent, which then stays off.
   *
   * @throws ReservationNotFoundError for an unknown id or another user's reservation.
   * @throws ReservationStartedError when the reservation has started (`start <= now`).
   */
  async setReminder(userId: string, id: string, remind: boolean): Promise<Reservation> {
    const now = this.clock.now();
    const found = await this.repository.findOwnWithCharger(id, userId);
    if (!found) {
      throw new ReservationNotFoundError(id);
    }
    const { reservation } = found;
    if (reservation.startAt <= now) {
      throw new ReservationStartedError(reservation.startAt);
    }
    if (reservation.reminderSentAt) {
      return toReservation(reservation, found.charger);
    }

    const time = remind ? await this.reminderTime(userId, reservation.startAt, now) : null;
    // The dispatch may have sent the reminder in the meantime; the answer then shows that.
    await this.repository.setRemindAt(id, userId, time, now);
    const updated = await this.repository.findOwnWithCharger(id, userId);
    if (!updated) {
      throw new ReservationNotFoundError(id);
    }
    return toReservation(updated.reservation, updated.charger);
  }

  /**
   * Confirms that the client of `userId` is at the charger of their reservation (D-149): by a
   * location within 150 m, which is not stored, or by the code on the charger's screen. A repeated
   * confirmation changes nothing and succeeds.
   *
   * @throws ReservationNotFoundError for an unknown id or another user's reservation.
   * @throws ReservationCancelledError for a cancelled reservation.
   * @throws CheckInNotOpenError / CheckInClosedError outside 15 minutes around the start.
   * @throws TooFarFromChargerError for a location further than 150 m.
   * @throws InvalidChargerCodeError for a wrong code; TooManyCodeAttemptsError after 5 of them.
   */
  async checkIn(userId: string, id: string, request: CheckInRequest): Promise<Reservation> {
    const now = this.clock.now();
    const target = await this.repository.findCheckInTarget(id, userId);
    if (!target) {
      throw new ReservationNotFoundError(id);
    }
    const { reservation, charger, place } = target;
    if (reservation.checkedInAt) {
      return toReservation(reservation, charger);
    }
    if (reservation.status === 'CANCELLED') {
      throw new ReservationCancelledError();
    }
    assertCheckInOpen(reservation.startAt, now);

    // The request schema lets through exactly one of the two.
    if (request.location) {
      assertNearCharger(request.location, place);
    } else {
      if (reservation.checkInFailures >= MAX_CHARGER_CODE_ATTEMPTS) {
        throw new TooManyCodeAttemptsError();
      }
      if (!isChargerCode(place.codeSecret, request.code ?? '', now)) {
        const failures = await this.repository.addCodeFailure(id);
        throw new InvalidChargerCodeError(Math.max(0, MAX_CHARGER_CODE_ATTEMPTS - failures));
      }
    }

    await this.repository.checkIn(id, userId, now, request.location ? 'LOCATION' : 'CODE');
    const updated = await this.repository.findOwnWithCharger(id, userId);
    if (!updated) {
      throw new ReservationNotFoundError(id);
    }
    return toReservation(updated.reservation, updated.charger);
  }

  /**
   * When to remind of a reservation starting at `start`. With reminders turned off in the account
   * the reservation still gets a time, by the default lead: turning them on again reminds of it
   * (D-190).
   */
  /**
   * E-mails the new reservation with when to confirm arrival (D-225). The reservation stands when
   * the e-mail fails; the activity log says so. Nothing is logged where no e-mail goes out at all
   * (no `RESEND_API_KEY`, the CLI), as nothing was sent.
   */
  private async emailBooked(booker: Booker, reservation: Reservation): Promise<void> {
    let sent = true;
    try {
      await this.mailer.send({
        to: booker.email,
        ...reservationBookedEmail({
          firstName: booker.firstName,
          reservationId: reservation.id,
          start: new Date(reservation.start),
          end: new Date(reservation.end),
          charger: reservation.charger,
          appUrl: this.config.appUrl,
        }),
      });
    } catch (error) {
      sent = false;
      this.logger.warn(
        `Booking e-mail not sent: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    if (this.mailer.delivers) {
      await this.activity.record({
        source: 'MAIL',
        action: 'mail.booked',
        ok: sent,
        actor: booker.email,
        details: {
          reservation: reservationNumber(reservation.id),
          user: booker.email,
          charger: reservation.charger.code,
        },
      });
    }
  }

  private async reminderTime(userId: string, start: Date, now: Date): Promise<Date | null> {
    const lead = (await this.repository.findRemindLead(userId)) ?? DEFAULT_REMIND_LEAD_MIN;
    return remindAt(start, lead, now);
  }

  /**
   * Cancels a reservation of `userId` before it starts (D-23). Cancelling an already cancelled
   * reservation changes nothing and succeeds, so a repeated request is harmless.
   *
   * @throws ReservationNotFoundError for an unknown id or another user's reservation.
   * @throws ReservationStartedError when the reservation has started (`start <= now`).
   */
  async cancel(userId: string, id: string): Promise<void> {
    const now = this.clock.now();
    if (await this.repository.cancel(id, userId, now)) {
      return;
    }

    // Nothing was cancelled; find out why.
    const reservation = await this.repository.findOwn(id, userId);
    if (!reservation) {
      throw new ReservationNotFoundError(id);
    }
    if (reservation.status === 'CANCELLED') {
      return;
    }
    throw new ReservationStartedError(reservation.startAt);
  }
}

function toReservation(row: ReservationRow, charger: Reservation['charger']): Reservation {
  return {
    id: row.id,
    charger: { id: charger.id, code: charger.code, name: charger.name, city: charger.city },
    start: row.startAt.toISOString(),
    end: row.endAt.toISOString(),
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
    remindAt: row.remindAt?.toISOString() ?? null,
    reminderSentAt: row.reminderSentAt?.toISOString() ?? null,
    checkedInAt: row.checkedInAt?.toISOString() ?? null,
  };
}
