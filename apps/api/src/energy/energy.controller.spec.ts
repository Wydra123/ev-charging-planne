import {
  BestWindowResponseSchema,
  EnergyMixResponseSchema,
  EnergySlotsResponseSchema,
  ErrorResponseSchema,
} from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterEach, describe, expect, it } from 'vitest';

import { loadGenerationFixture } from '../../test/fixtures/generation-fixture';
import { configureApp } from '../app.setup';
import { Clock, FixedClock } from '../common/clock';
import { ClockModule } from '../common/clock.module';
import { CarbonIntensityClient } from './carbon-intensity.client';
import type { GenerationSlot } from './domain/generation-slot';
import { EnergyModule } from './energy.module';
import { UpstreamUnavailableError } from './upstream-unavailable.error';

describe('energy endpoints', () => {
  let app: INestApplication<App> | undefined;

  /** App with the energy module, a fixed clock and a stub in place of the Carbon Intensity API. */
  async function startApp(
    fetchGeneration: () => Promise<GenerationSlot[]> = () =>
      Promise.resolve(loadGenerationFixture()),
  ): Promise<App> {
    const moduleRef = await Test.createTestingModule({ imports: [ClockModule, EnergyModule] })
      .overrideProvider(Clock)
      .useValue(new FixedClock('2026-12-09T13:40:00Z'))
      .overrideProvider(CarbonIntensityClient)
      .useValue({ fetchGeneration })
      .compile();

    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
    return app.getHttpServer();
  }

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  describe('GET /api/energy/mix', () => {
    it('returns the mix of the three UK days', async () => {
      const response = await request(await startApp())
        .get('/api/energy/mix')
        .expect(200);

      const body = EnergyMixResponseSchema.parse(response.body);
      expect(body.cleanestDate).toBe('2026-12-10');
      expect(body.days.map((day) => [day.date, day.cleanShare, day.isComplete])).toEqual([
        ['2026-12-09', 59.39, true],
        ['2026-12-10', 66.7, true],
        ['2026-12-11', 56.29, false],
      ]);
    });

    it('answers 503 UPSTREAM_UNAVAILABLE when the API fails and nothing is cached', async () => {
      const server = await startApp(() => Promise.reject(new UpstreamUnavailableError()));

      const response = await request(server).get('/api/energy/mix').expect(503);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('UPSTREAM_UNAVAILABLE');
    });
  });

  describe('GET /api/energy/slots', () => {
    it('returns the clean share of every half-hour in the 48-hour horizon', async () => {
      const response = await request(await startApp())
        .get('/api/energy/slots')
        .expect(200);

      const { slots } = EnergySlotsResponseSchema.parse(response.body);
      // From the first whole half-hour after 13:40 to the last one ending by 13:40 two days later.
      expect(slots).toHaveLength(95);
      expect(slots[0]).toEqual({
        from: '2026-12-09T14:00:00.000Z',
        to: '2026-12-09T14:30:00.000Z',
        cleanShare: 53.8,
      });
      expect(slots.at(-1)).toEqual({
        from: '2026-12-11T13:00:00.000Z',
        to: '2026-12-11T13:30:00.000Z',
        cleanShare: 49,
      });
    });

    it('answers 503 UPSTREAM_UNAVAILABLE when the API fails and nothing is cached', async () => {
      const server = await startApp(() => Promise.reject(new UpstreamUnavailableError()));

      const response = await request(server).get('/api/energy/slots').expect(503);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('UPSTREAM_UNAVAILABLE');
    });
  });

  describe('GET /api/energy/best-window', () => {
    it('returns the cleanest window for the given hours', async () => {
      const response = await request(await startApp())
        .get('/api/energy/best-window?hours=3')
        .expect(200);

      expect(BestWindowResponseSchema.parse(response.body).window).toEqual({
        start: '2026-12-10T03:00:00.000Z',
        end: '2026-12-10T06:00:00.000Z',
        hours: 3,
        cleanShare: 79.17,
      });
    });

    it.each(['hours=0', 'hours=7', 'hours=abc', 'hours=1.5', 'hours=', ''])(
      'rejects "?%s" with 400 VALIDATION_ERROR',
      async (query) => {
        const response = await request(await startApp())
          .get(`/api/energy/best-window?${query}`)
          .expect(400);

        const { error } = ErrorResponseSchema.parse(response.body);
        expect(error.code).toBe('VALIDATION_ERROR');
        expect(error.details).toEqual({
          issues: [{ path: 'hours', message: expect.any(String) as unknown }],
        });
      },
    );

    it('answers 503 UPSTREAM_UNAVAILABLE when the API fails and nothing is cached', async () => {
      const server = await startApp(() => Promise.reject(new UpstreamUnavailableError()));

      const response = await request(server).get('/api/energy/best-window?hours=1').expect(503);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('UPSTREAM_UNAVAILABLE');
    });

    it('answers 503 INSUFFICIENT_DATA when no window fits the forecast', async () => {
      const server = await startApp(() => Promise.resolve([]));

      const response = await request(server).get('/api/energy/best-window?hours=1').expect(503);

      expect(ErrorResponseSchema.parse(response.body).error).toEqual({
        code: 'INSUFFICIENT_DATA',
        message: expect.any(String) as unknown,
        details: { hours: 1 },
      });
    });
  });
});
