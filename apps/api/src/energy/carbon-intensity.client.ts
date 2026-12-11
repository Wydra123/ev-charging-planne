import { FuelSchema, FUELS } from '@ev/shared';
import { Logger } from '@nestjs/common';
import { z } from 'zod';

import type { GenerationSlot } from './domain/generation-slot';
import { UpstreamUnavailableError } from './upstream-unavailable.error';

export interface CarbonIntensityClientOptions {
  baseUrl?: string;
  /** Per-attempt timeout (D-16). */
  timeoutMs?: number;
}

const DEFAULT_BASE_URL = 'https://api.carbonintensity.org.uk';
const DEFAULT_TIMEOUT_MS = 8_000;

// The API sends instants without seconds, e.g. "2026-12-08T23:30Z".
const ApiInstantSchema = z.iso.datetime({ precision: -1 }).transform((value) => new Date(value));

const GenerationResponseSchema = z.object({
  data: z.array(
    z.object({
      from: ApiInstantSchema,
      to: ApiInstantSchema,
      generationmix: z.array(z.object({ fuel: z.string(), perc: z.number().nonnegative() })),
    }),
  ),
});

type RawSlot = z.infer<typeof GenerationResponseSchema>['data'][number];

// A record keyed by an enum is exhaustive in Zod 4: every known fuel must be present.
const FuelMixSchema = z.record(FuelSchema, z.number().nonnegative());

/** Failure worth one more attempt (network error or 5xx), as opposed to a final one. */
class RetryableError extends Error {}

/**
 * Client of the Carbon Intensity API generation endpoint (R-DATA-1).
 * Every failure surfaces as {@link UpstreamUnavailableError}; the cause is only logged.
 */
export class CarbonIntensityClient {
  private readonly logger = new Logger(CarbonIntensityClient.name);
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(options: CarbonIntensityClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  /**
   * Generation mix in half-hour slots between `from` and `to`, as the API returns them
   * (possibly unsorted, duplicated or with an extra slot ending at `from`; see normalizeSlots).
   */
  async fetchGeneration(from: Date, to: Date): Promise<GenerationSlot[]> {
    const url = `${this.baseUrl}/generation/${formatApiInstant(from)}/${formatApiInstant(to)}`;
    try {
      return await this.requestWithRetry(url);
    } catch (error) {
      this.logger.error(`Carbon Intensity API request failed (${url}): ${describe(error)}`);
      throw new UpstreamUnavailableError();
    }
  }

  // One retry after a network error or a 5xx (D-16). A timeout is not retried: the API already
  // had 8 s, and a second attempt would double the wait before the stale-cache fallback.
  private async requestWithRetry(url: string): Promise<GenerationSlot[]> {
    try {
      return await this.request(url);
    } catch (error) {
      if (!(error instanceof RetryableError)) {
        throw error;
      }
      this.logger.warn(`Retrying ${url} after: ${error.message}`);
      return this.request(url);
    }
  }

  private async request(url: string): Promise<GenerationSlot[]> {
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'TimeoutError') {
        throw new Error(`Timed out after ${this.timeoutMs} ms`, { cause: error });
      }
      throw new RetryableError(`Network error: ${describe(error)}`, { cause: error });
    }

    if (response.status >= 500) {
      throw new RetryableError(`HTTP ${response.status}`);
    }
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const parsed = GenerationResponseSchema.safeParse(await response.json());
    if (!parsed.success) {
      throw new Error(`Unexpected response shape: ${z.prettifyError(parsed.error)}`);
    }
    return parsed.data.data.map((slot) => this.toSlot(slot));
  }

  /** Requires every known fuel; ignores fuels the API might add later (logged, not fatal). */
  private toSlot(slot: RawSlot): GenerationSlot {
    const known = slot.generationmix.filter(({ fuel }) => isKnownFuel(fuel));
    if (known.length < slot.generationmix.length) {
      const unknown = slot.generationmix.filter(({ fuel }) => !isKnownFuel(fuel));
      this.logger.warn(
        `Ignoring unknown fuels ${unknown.map(({ fuel }) => fuel).join(', ')} ` +
          `in slot ${slot.from.toISOString()}`,
      );
    }

    const fuels = FuelMixSchema.safeParse(
      Object.fromEntries(known.map(({ fuel, perc }) => [fuel, perc])),
    );
    if (!fuels.success) {
      throw new Error(
        `Slot ${slot.from.toISOString()} has an incomplete mix: ${z.prettifyError(fuels.error)}`,
      );
    }
    return { from: slot.from, to: slot.to, fuels: fuels.data };
  }
}

function isKnownFuel(fuel: string): boolean {
  return (FUELS as readonly string[]).includes(fuel);
}

/** The API expects `YYYY-MM-DDThh:mmZ`. */
function formatApiInstant(instant: Date): string {
  return `${instant.toISOString().slice(0, 16)}Z`;
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
