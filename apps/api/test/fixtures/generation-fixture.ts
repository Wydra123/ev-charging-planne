import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Fuel } from '@ev/shared';

import type { GenerationSlot } from '../../src/energy/domain/generation-slot';

interface RawGenerationResponse {
  data: { from: string; to: string; generationmix: { fuel: Fuel; perc: number }[] }[];
}

/**
 * Real `/generation` response captured on 2026-12-09 (127 slots, 2026-12-08T23:30Z – 2026-12-11T15:00Z),
 * converted to slots the way CarbonIntensityClient does. Used by the domain tests' oracles.
 */
export function loadGenerationFixture(): GenerationSlot[] {
  const raw = JSON.parse(
    readFileSync(join(__dirname, 'carbon-generation-2026-12-09.json'), 'utf8'),
  ) as RawGenerationResponse;

  return raw.data.map((slot) => ({
    from: new Date(slot.from),
    to: new Date(slot.to),
    fuels: Object.fromEntries(slot.generationmix.map(({ fuel, perc }) => [fuel, perc])) as Record<
      Fuel,
      number
    >,
  }));
}
