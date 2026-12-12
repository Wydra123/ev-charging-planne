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

/** How long fetched generation data is served without asking the API again (D-16). */
export const CACHE_TTL_MS = 10 * 60 * 1000;

interface Generation {
  slots: GenerationSlot[];
  /** When the data was fetched from the API (D-17). */
  fetchedAt: Date;
  /** `true` when the API failed and older cached data is served instead (D-16). */
  stale: boolean;
}

interface CacheEntry {
  /** The fetched range; it changes when a new UK day starts. */
  key: string;
  slots: GenerationSlot[];
  fetchedAt: Date;
}

/**
 * Energy mix and charging windows for the HTTP API and the CLI (R-BE-1, R-BE-2).
 *
 * Both answers come from one fetch of the three UK days (today, tomorrow, the day after), which also
 * covers the 48-hour window horizon, so the mix and the window always describe the same data.
 * Responses already have the API contract's shape (percentages rounded, instants as ISO strings).
 */
@Injectable()
export class EnergyService {
  private readonly logger = new Logger(EnergyService.name);
  private cache: CacheEntry | null = null;
  // Shared by calls that arrive while a fetch is running (the web app loads mix and window together).
  private pending: { key: string; promise: Promise<Generation> } | null = null;
  // When the latest fetch failed, until one succeeds again; for the admin panel (D-205).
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

  /**
   * Cleanest window of `hours` in the next 48 hours; with `busy`, one that overlaps none of those
   * ranges (a charger's reservations, D-182).
   *
   * @throws InsufficientDataError when no window of `hours` fits the forecast.
   */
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

  /** Clean share of each half-hour a charging window could use (D-14), from the same fetch. */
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

  /**
   * The latest data fetched from the Carbon Intensity API since the process started, and when the
   * latest try failed if none has worked since (D-205).
   */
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
      // Only data for the same range is a valid fallback: yesterday's days would be the wrong days.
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

/** Rounds to 2 decimal places (D-30). `toFixed` would turn 77.925 into 77.92 (binary floats). */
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
