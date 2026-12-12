import type { Charger, ChargerNear, LatLng } from '@ev/shared';
import { Injectable } from '@nestjs/common';

import { ChargerNotFoundError } from './charger-not-found.error';
import { ChargersRepository } from './chargers.repository';
import { byDistance } from './domain/by-distance';

@Injectable()
export class ChargersService {
  constructor(private readonly repository: ChargersRepository) {}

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
}
