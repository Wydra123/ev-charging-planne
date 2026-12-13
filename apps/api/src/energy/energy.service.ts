import type {
  BestWindowResponse,
  DayMix,
  EnergyMixResponse,
  EnergySlotsResponse,
} from '@ev/shared';
import { Injectable, Logger } from '@nestjs/common';

import { Clock } from '../common/clock';
import { CarbonIntensityClient } from './carbon-intensity.client';
import { bestWindow } from './domain/best-window';
import { cleanShareSeries } from './domain/clean-share-series';
import { dailyMix } from './domain/daily-mix';
import type { GenerationSlot } from './domain/generation-slot';
import { normalizeSlots, type TimeRange } from './domain/normalize-slots';
import { ukDayRanges, type UkDay } from './domain/uk-day-ranges';
import { InsufficientDataError } from './insufficient-data.error';
import { UpstreamUnavailableError } from './upstream-unavailable.error';

export const CACHE_TTL_MS = 10 * 60 * 1000;

interface Generation {
  slots: GenerationSlot[];
  fetchedAt: Date;
  stale: boolean;
}

interface CacheEntry {
  key: string;
  slots: GenerationSlot[];
  fetchedAt: Date;
}

@Injectable()
export class EnergyService {
  private readonly logger = new Logger(EnergyService.name);
  private cache: CacheEntry | null = null;
  private pending: { key: string; promise: Promise<Generation> } | null = null;
  private failedAt: Date | null = null;

  constructor(
    private readonly client: CarbonIntensityClient,
    private readonly clock: Clock,
  ) {}

  async getMix(): Promise<EnergyMixResponse> {
    const days = ukDayRanges(this.clock.now());
    const generation = await this.loadGeneration(days);
    const mix = dailyMix(generation.slots, days);

    return {
      generatedAt: generation.fetchedAt.toISOString(),
      stale: generation.stale,
      cleanestDate: mix.cleanestDate,
      days: mix.days.map(roundDayMix),
    };
  }

  async getBestWindow(hours: number, busy: readonly TimeRange[] = []): Promise<BestWindowResponse> {
    const now = this.clock.now();
    const generation = await this.loadGeneration(ukDayRanges(now));
    const window = bestWindow(generation.slots, hours, now, busy);
    if (window === null) {
      throw new InsufficientDataError(hours);
    }

    return {
      generatedAt: generation.fetchedAt.toISOString(),
      stale: generation.stale,
      window: {
        start: window.start.toISOString(),
        end: window.end.toISOString(),
        hours: window.hours,
        cleanShare: roundPercent(window.cleanShare),
      },
    };
  }

  async getCleanShareForecast(): Promise<EnergySlotsResponse> {
    const now = this.clock.now();
    const generation = await this.loadGeneration(ukDayRanges(now));

    return {
      generatedAt: generation.fetchedAt.toISOString(),
      stale: generation.stale,
      slots: cleanShareSeries(generation.slots, now).map((slot) => ({
        from: slot.from.toISOString(),
        to: slot.to.toISOString(),
        cleanShare: roundPercent(slot.cleanShare),
      })),
    };
  }

  upstreamStatus(): { fetchedAt: Date | null; failedAt: Date | null } {
    return { fetchedAt: this.cache?.fetchedAt ?? null, failedAt: this.failedAt };
  }

  private loadGeneration(days: readonly UkDay[]): Promise<Generation> {
    const range = spanOf(days);
    const key = `${range.start.toISOString()}/${range.end.toISOString()}`;
    const cached = this.cache?.key === key ? this.cache : null;

    if (cached && this.clock.now().getTime() - cached.fetchedAt.getTime() < CACHE_TTL_MS) {
      return Promise.resolve({ slots: cached.slots, fetchedAt: cached.fetchedAt, stale: false });
    }
    if (this.pending?.key === key) {
      return this.pending.promise;
    }

    const promise = this.fetchGeneration(key, range, cached).finally(() => {
      if (this.pending?.promise === promise) {
        this.pending = null;
      }
    });
    this.pending = { key, promise };
    return promise;
  }

  private async fetchGeneration(
    key: string,
    range: TimeRange,
    fallback: CacheEntry | null,
  ): Promise<Generation> {
    try {
      const raw = await this.client.fetchGeneration(range.start, range.end);
      const entry = { key, slots: normalizeSlots(raw, range), fetchedAt: this.clock.now() };
      this.cache = entry;
      this.failedAt = null;
      return { slots: entry.slots, fetchedAt: entry.fetchedAt, stale: false };
    } catch (error) {
      this.failedAt = this.clock.now();
      if (fallback && error instanceof UpstreamUnavailableError) {
        this.logger.warn(`Serving stale energy data from ${fallback.fetchedAt.toISOString()}`);
        return { slots: fallback.slots, fetchedAt: fallback.fetchedAt, stale: true };
      }
      throw error;
    }
  }
}

function spanOf(days: readonly UkDay[]): TimeRange {
  const first = days[0];
  const last = days.at(-1);
  if (!first || !last) {
    throw new Error('ukDayRanges returned no days');
  }
  return { start: first.start, end: last.end };
}

function roundPercent(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundDayMix(day: DayMix): DayMix {
  return {
    ...day,
    fuels: Object.fromEntries(
      Object.entries(day.fuels).map(([fuel, share]) => [fuel, roundPercent(share)]),
    ),
    cleanShare: day.cleanShare === null ? null : roundPercent(day.cleanShare),
    slots: day.slots.map((slot) => ({ ...slot, cleanShare: roundPercent(slot.cleanShare) })),
  };
}
