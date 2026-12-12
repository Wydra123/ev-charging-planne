import { BestWindowResponseSchema, EnergyMixResponseSchema } from '@ev/shared';
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { loadGenerationFixture } from '../../test/fixtures/generation-fixture';
import { Clock, FixedClock } from '../common/clock';
import { ClockModule } from '../common/clock.module';
import { CarbonIntensityClient } from './carbon-intensity.client';
import type { GenerationSlot } from './domain/generation-slot';
import { EnergyModule } from './energy.module';
import { CACHE_TTL_MS, EnergyService } from './energy.service';
import { InsufficientDataError } from './insufficient-data.error';
import { UpstreamUnavailableError } from './upstream-unavailable.error';

const NOW = '2026-12-09T13:40:00Z';

function setup() {
  const clock = new FixedClock(NOW);
  const client = new CarbonIntensityClient();
  const fetchGeneration = vi
    .spyOn(client, 'fetchGeneration')
    .mockResolvedValue(loadGenerationFixture());
  return { clock, fetchGeneration, service: new EnergyService(client, clock) };
}

describe('EnergyService', () => {
  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  describe('with the 2026-12-09 fixture', () => {
    it('fetches the three UK days at once', async () => {
      const { service, fetchGeneration } = setup();

      await service.getMix();

      expect(fetchGeneration).toHaveBeenCalledWith(
        new Date('2026-12-09T00:00:00Z'),
        new Date('2026-12-12T00:00:00Z'),
      );
    });

    it('returns the daily mix in the API shape, rounded to 2 decimals', async () => {
      const { service } = setup();

      const mix = await service.getMix();

      expect(EnergyMixResponseSchema.parse(mix)).toEqual(mix);
      expect(mix).toMatchObject({
        generatedAt: '2026-12-09T13:40:00.000Z',
        stale: false,
        cleanestDate: '2026-12-10',
      });
      expect(mix.days.map((day) => day.cleanShare)).toEqual([59.39, 66.7, 56.29]);
      expect(mix.days[0]?.fuels).toEqual({
        biomass: 6.56,
        coal: 0,
        imports: 1.97,
        gas: 38.18,
        nuclear: 11.36,
        other: 0.43,
        hydro: 0.32,
        solar: 0.79,
        wind: 40.35,
      });
      expect(mix.days[2]).toMatchObject({ slotsAvailable: 30, isComplete: false });
      // Unrounded, the first two are 77.80000000000001 and 77.69999999999999.
      expect(mix.days[0]?.slots.slice(7, 10)).toEqual([
        { from: '2026-12-09T03:30:00.000Z', cleanShare: 77.8 },
        { from: '2026-12-09T04:00:00.000Z', cleanShare: 77.7 },
        { from: '2026-12-09T04:30:00.000Z', cleanShare: 79.9 },
      ]);
    });

    it('returns the best window in the API shape', async () => {
      const { service } = setup();

      const response = await service.getBestWindow(3);

      expect(BestWindowResponseSchema.parse(response)).toEqual(response);
      expect(response).toEqual({
        generatedAt: '2026-12-09T13:40:00.000Z',
        stale: false,
        window: {
          start: '2026-12-10T03:00:00.000Z',
          end: '2026-12-10T06:00:00.000Z',
          hours: 3,
          cleanShare: 79.17,
        },
      });
    });

    it('rounds an exact half up (77.925 → 77.93)', async () => {
      const { service } = setup();

      const { window } = await service.getBestWindow(4);

      expect(window.cleanShare).toBe(77.93);
    });
  });

  it('returns the clean share of each half-hour in the window horizon from the same fetch', async () => {
    const { service, fetchGeneration } = setup();

    const window = await service.getBestWindow(1);
    const forecast = await service.getCleanShareForecast();

    expect(fetchGeneration).toHaveBeenCalledTimes(1);
    expect(forecast.generatedAt).toBe(window.generatedAt);
    expect(forecast.slots).toHaveLength(95);
    expect(forecast.slots[0]).toMatchObject({
      from: '2026-12-09T14:00:00.000Z',
      to: '2026-12-09T14:30:00.000Z',
    });
    const inWindow = forecast.slots.filter(
      (slot) => slot.from >= window.window.start && slot.to <= window.window.end,
    );
    // The two half-hours of the best 1-hour window average 80.7 %.
    expect(inWindow).toHaveLength(2);
    expect((inWindow[0]?.cleanShare ?? 0) + (inWindow[1]?.cleanShare ?? 0)).toBeCloseTo(161.4, 1);
  });

  it('throws INSUFFICIENT_DATA when no window fits the forecast', async () => {
    const { service, fetchGeneration } = setup();
    fetchGeneration.mockResolvedValue([]);

    await expect(service.getBestWindow(1)).rejects.toBeInstanceOf(InsufficientDataError);
  });

  describe('caching', () => {
    it('serves both answers from the cache for 10 minutes', async () => {
      const { service, clock, fetchGeneration } = setup();

      await service.getMix();
      clock.advance(CACHE_TTL_MS - 1);
      const window = await service.getBestWindow(1);

      expect(fetchGeneration).toHaveBeenCalledTimes(1);
      expect(window.generatedAt).toBe('2026-12-09T13:40:00.000Z');
    });

    it('fetches again once the cache is 10 minutes old', async () => {
      const { service, clock, fetchGeneration } = setup();

      await service.getMix();
      clock.advance(CACHE_TTL_MS);
      const mix = await service.getMix();

      expect(fetchGeneration).toHaveBeenCalledTimes(2);
      expect(mix.generatedAt).toBe('2026-12-09T13:50:00.000Z');
    });

    it('serves the expired cache as stale when the API fails', async () => {
      const { service, clock, fetchGeneration } = setup();
      const fresh = await service.getMix();

      clock.advance(CACHE_TTL_MS);
      fetchGeneration.mockRejectedValue(new UpstreamUnavailableError());
      const stale = await service.getMix();

      expect(stale).toEqual({ ...fresh, stale: true });
    });

    it('throws UPSTREAM_UNAVAILABLE when the API fails and nothing is cached', async () => {
      const { service, fetchGeneration } = setup();
      fetchGeneration.mockRejectedValue(new UpstreamUnavailableError());

      await expect(service.getMix()).rejects.toBeInstanceOf(UpstreamUnavailableError);
      await expect(service.getBestWindow(1)).rejects.toBeInstanceOf(UpstreamUnavailableError);
      expect(fetchGeneration).toHaveBeenCalledTimes(2);
    });

    it('fetches the new days when a new UK day starts', async () => {
      const { service, clock, fetchGeneration } = setup();

      await service.getMix();
      clock.set('2026-12-10T00:00:00Z');
      await service.getMix();

      expect(fetchGeneration).toHaveBeenLastCalledWith(
        new Date('2026-12-10T00:00:00Z'),
        new Date('2026-12-13T00:00:00Z'),
      );
    });

    it("does not serve yesterday's days as stale data", async () => {
      const { service, clock, fetchGeneration } = setup();

      await service.getMix();
      clock.set('2026-12-10T00:00:00Z');
      fetchGeneration.mockRejectedValue(new UpstreamUnavailableError());

      await expect(service.getMix()).rejects.toBeInstanceOf(UpstreamUnavailableError);
    });

    it('shares one fetch between calls made while it is running', async () => {
      const { service, fetchGeneration } = setup();
      let respond: (slots: GenerationSlot[]) => void = () => undefined;
      fetchGeneration.mockReturnValue(new Promise((resolve) => (respond = resolve)));

      const mix = service.getMix();
      const window = service.getBestWindow(3);
      respond(loadGenerationFixture());

      await expect(mix).resolves.toMatchObject({ cleanestDate: '2026-12-10' });
      await expect(window).resolves.toMatchObject({ window: { cleanShare: 79.17 } });
      expect(fetchGeneration).toHaveBeenCalledTimes(1);
    });
  });

  it('is wired by EnergyModule with the global clock', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [ClockModule, EnergyModule] })
      .overrideProvider(Clock)
      .useValue(new FixedClock(NOW))
      .overrideProvider(CarbonIntensityClient)
      .useValue({ fetchGeneration: () => Promise.resolve(loadGenerationFixture()) })
      .compile();

    const mix = await moduleRef.get(EnergyService).getMix();

    expect(mix.cleanestDate).toBe('2026-12-10');
  });
});
