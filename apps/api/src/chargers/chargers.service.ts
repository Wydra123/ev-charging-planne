import type { Charger } from '@ev/shared';
import { Injectable } from '@nestjs/common';

import { ChargerNotFoundError } from './charger-not-found.error';
import { ChargersRepository } from './chargers.repository';

@Injectable()
export class ChargersService {
  constructor(private readonly repository: ChargersRepository) {}

  list(): Promise<Charger[]> {
    return this.repository.findAll();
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
