import type { Booking, BookingsQuery, CreateReservationRequest, Reservation } from '@ev/shared';
import { Injectable } from '@nestjs/common';

import { ChargersService } from '../chargers/chargers.service';
import { Clock } from '../common/clock';
import { PG_EXCLUSION_VIOLATION, pgErrorCode } from '../database/pg-error';
import { validateReservation } from './domain/validate-reservation';
import { ReservationNotFoundError } from './reservation-not-found.error';
import { ReservationStartedError } from './reservation-started.error';
import { ReservationsRepository, type ReservationRow } from './reservations.repository';
import { SlotTakenError } from './slot-taken.error';

@Injectable()
export class ReservationsService {
  constructor(
    private readonly repository: ReservationsRepository,
    private readonly chargersService: ChargersService,
    private readonly clock: Clock,
  ) {}

  /**
   * Books a charger for `clientId` (R-BE-4). Checks, in order: the booking rules (422, no database
   * access), the charger (404), and overlaps with other reservations (409, decided by the database).
   */
  async create(clientId: string, request: CreateReservationRequest): Promise<Reservation> {
    const now = this.clock.now();
    const { start, end } = validateReservation(
      { start: new Date(request.start), hours: request.hours },
      now,
    );
    const charger = await this.chargersService.get(request.chargerId);

    try {
      const row = await this.repository.insert({
        chargerId: charger.id,
        clientId,
        start,
        end,
        createdAt: now,
      });
      return toReservation(row, charger);
    } catch (error) {
      if (pgErrorCode(error) === PG_EXCLUSION_VIOLATION) {
        throw new SlotTakenError(await this.repository.findActiveOverlap(charger.id, start, end));
      }
      throw error;
    }
  }

  /** All reservations of `clientId`, upcoming, past and cancelled, ordered by start (R-BE-4). */
  async list(clientId: string): Promise<Reservation[]> {
    const rows = await this.repository.findByClient(clientId);
    return rows.map(({ reservation, charger }) => toReservation(reservation, charger));
  }

  /**
   * Busy time ranges of a charger within `[from, to)`, for the calendar (D-25). `mine` is true for
   * reservations of `clientId`; without a client id every range is someone else's.
   *
   * @throws ChargerNotFoundError when no charger has this id.
   */
  async listBookings(
    chargerId: string,
    query: BookingsQuery,
    clientId: string | undefined,
  ): Promise<Booking[]> {
    const charger = await this.chargersService.get(chargerId);
    const rows = await this.repository.findBookings(
      charger.id,
      new Date(query.from),
      new Date(query.to),
      clientId,
    );
    return rows.map(({ start, end, mine }) => ({
      start: start.toISOString(),
      end: end.toISOString(),
      mine,
    }));
  }

  /**
   * Cancels a reservation of `clientId` before it starts (D-23). Cancelling an already cancelled
   * reservation changes nothing and succeeds, so a repeated request is harmless.
   *
   * @throws ReservationNotFoundError for an unknown id or another client's reservation.
   * @throws ReservationStartedError when the reservation has started (`start <= now`).
   */
  async cancel(clientId: string, id: string): Promise<void> {
    const now = this.clock.now();
    if (await this.repository.cancel(id, clientId, now)) {
      return;
    }

    // Nothing was cancelled; find out why.
    const reservation = await this.repository.findOwn(id, clientId);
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
  };
}
