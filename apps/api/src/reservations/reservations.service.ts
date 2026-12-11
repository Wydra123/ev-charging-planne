import type { Charger, CreateReservationRequest, Reservation } from '@ev/shared';
import { Injectable } from '@nestjs/common';

import { ChargersService } from '../chargers/chargers.service';
import { Clock } from '../common/clock';
import { PG_EXCLUSION_VIOLATION, pgErrorCode } from '../database/pg-error';
import { validateReservation } from './domain/validate-reservation';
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
}

function toReservation(row: ReservationRow, charger: Charger): Reservation {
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
