import type { Charger, ChargerNear, ChargerScreen, LatLng } from '@ev/shared';
import { Injectable } from '@nestjs/common';

import { Clock } from '../common/clock';
import { chargerCode, chargerCodeValidUntil } from '../reservations/domain/charger-code';
import { ChargerNotFoundError } from './charger-not-found.error';
import { ChargersRepository } from './chargers.repository';
import { byDistance } from './domain/by-distance';

@Injectable()
export class ChargersService {
  constructor(
    private readonly repository: ChargersRepository,
    private readonly clock: Clock,
  ) {}

  list(): Promise<Charger[]> {
    return this.repository.findAll();
  }

  /** All chargers from the nearest to `point`, with their distances (D-187). */
  async listNear(point: LatLng): Promise<ChargerNear[]> {
    return byDistance(await this.repository.findAll(), point);
  }

  /** @throws ChargerNotFoundError when no charger has this id. */
  async get(id: string): Promise<Charger> {
    const charger = await this.repository.findById(id);
    if (!charger) {
      throw new ChargerNotFoundError(id);
    }
    return charger;
  }

  /**
   * What the charger's screen shows now (D-199): the arrival code that `POST
   * /api/reservations/:id/check-in` accepts, and when it changes.
   *
   * @throws ChargerNotFoundError when no charger has this id.
   */
  async screen(id: string): Promise<ChargerScreen> {
    const charger = await this.repository.findScreenKey(id);
    if (!charger) {
      throw new ChargerNotFoundError(id);
    }
    const now = this.clock.now();
    return {
      chargerCode: charger.code,
      code: chargerCode(charger.codeSecret, now),
      validUntil: chargerCodeValidUntil(now).toISOString(),
    };
  }
}
