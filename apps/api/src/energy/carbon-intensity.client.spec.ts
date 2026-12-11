import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { Logger } from '@nestjs/common';
import { delay, http, HttpResponse, type JsonBodyType } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { CarbonIntensityClient } from './carbon-intensity.client';
import { UpstreamUnavailableError } from './upstream-unavailable.error';

const GENERATION_URL = 'https://api.carbonintensity.org.uk/generation/:from/:to';
const FROM = new Date('2026-12-09T00:00:00Z');
const TO = new Date('2026-12-12T00:00:00Z');

// Served as-is by MSW; the client under test is what validates it.
const fixture = JSON.parse(
  readFileSync(join(__dirname, '../../test/fixtures/carbon-generation-2026-12-09.json'), 'utf8'),
) as JsonBodyType;

const slot = (generationmix: { fuel: string; perc: number }[]) => ({
  data: [{ from: '2026-12-09T00:00Z', to: '2026-12-09T00:30Z', generationmix }],
});
const fullMix = [
  { fuel: 'biomass', perc: 8 },
  { fuel: 'coal', perc: 0 },
  { fuel: 'imports', perc: 2 },
  { fuel: 'gas', perc: 30 },
  { fuel: 'nuclear', perc: 12 },
  { fuel: 'other', perc: 1 },
  { fuel: 'hydro', perc: 1 },
  { fuel: 'solar', perc: 0 },
  { fuel: 'wind', perc: 46 },
];

const server = setupServer();

describe('CarbonIntensityClient', () => {
  let calls: number;
  let loggedErrors: unknown[];

  /** Registers responses for consecutive requests; the last one repeats. */
  function respond(...responses: (() => Response | Promise<Response>)[]): void {
    server.use(
      http.get(GENERATION_URL, () => {
        const next = responses[Math.min(calls, responses.length - 1)];
        calls += 1;
        return next?.();
      }),
    );
  }

  beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
  beforeEach(() => {
    calls = 0;
    loggedErrors = [];
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, 'error').mockImplementation((message: unknown) => {
      loggedErrors.push(message);
    });
  });
  afterEach(() => {
    server.resetHandlers();
    vi.restoreAllMocks();
  });
  afterAll(() => server.close());

  it('fetches and parses the generation mix', async () => {
    let requestedPath = '';
    server.use(
      http.get(GENERATION_URL, ({ request }) => {
        requestedPath = new URL(request.url).pathname;
        return HttpResponse.json(fixture);
      }),
    );

    const slots = await new CarbonIntensityClient().fetchGeneration(FROM, TO);

    expect(requestedPath).toBe('/generation/2026-12-09T00:00Z/2026-12-12T00:00Z');
    expect(slots).toHaveLength(127);
    expect(slots[0]).toEqual({
      from: new Date('2026-12-08T23:30:00Z'),
      to: new Date('2026-12-09T00:00:00Z'),
      fuels: {
        biomass: 8.3,
        coal: 0,
        imports: 0.1,
        gas: 23.6,
        nuclear: 12.6,
        other: 1.3,
        hydro: 1.4,
        solar: 0,
        wind: 52.7,
      },
    });
  });

  it('retries once after a 5xx response', async () => {
    respond(
      () => new HttpResponse(null, { status: 500 }),
      () => HttpResponse.json(slot(fullMix)),
    );

    const slots = await new CarbonIntensityClient().fetchGeneration(FROM, TO);

    expect(slots).toHaveLength(1);
    expect(calls).toBe(2);
  });

  it('gives up after a second 5xx response', async () => {
    respond(() => new HttpResponse(null, { status: 503 }));

    await expect(new CarbonIntensityClient().fetchGeneration(FROM, TO)).rejects.toBeInstanceOf(
      UpstreamUnavailableError,
    );
    expect(calls).toBe(2);
  });

  it('retries once after a network error', async () => {
    respond(
      () => HttpResponse.error(),
      () => HttpResponse.json(slot(fullMix)),
    );

    await expect(new CarbonIntensityClient().fetchGeneration(FROM, TO)).resolves.toHaveLength(1);
    expect(calls).toBe(2);
  });

  it('fails on timeout without retrying', async () => {
    respond(async () => {
      await delay(1_000);
      return HttpResponse.json(slot(fullMix));
    });

    await expect(
      new CarbonIntensityClient({ timeoutMs: 50 }).fetchGeneration(FROM, TO),
    ).rejects.toBeInstanceOf(UpstreamUnavailableError);
    expect(calls).toBe(1);
    expect(loggedErrors.join()).toMatch(/Timed out after 50 ms/);
  });

  it('does not retry a 4xx response', async () => {
    respond(() => new HttpResponse(null, { status: 400 }));

    await expect(new CarbonIntensityClient().fetchGeneration(FROM, TO)).rejects.toBeInstanceOf(
      UpstreamUnavailableError,
    );
    expect(calls).toBe(1);
  });

  it('rejects a response with an unexpected shape', async () => {
    respond(() => HttpResponse.json({ data: [{ from: 'yesterday' }] }));

    await expect(new CarbonIntensityClient().fetchGeneration(FROM, TO)).rejects.toBeInstanceOf(
      UpstreamUnavailableError,
    );
    expect(calls).toBe(1);
    expect(loggedErrors.join()).toMatch(/Unexpected response shape/);
  });

  it('rejects a slot missing a known fuel', async () => {
    respond(() => HttpResponse.json(slot(fullMix.filter(({ fuel }) => fuel !== 'wind'))));

    await expect(new CarbonIntensityClient().fetchGeneration(FROM, TO)).rejects.toBeInstanceOf(
      UpstreamUnavailableError,
    );
    expect(loggedErrors.join()).toMatch(/incomplete mix/);
  });

  it('ignores a fuel it does not know', async () => {
    respond(() => HttpResponse.json(slot([...fullMix, { fuel: 'tidal', perc: 0.5 }])));

    const [first] = await new CarbonIntensityClient().fetchGeneration(FROM, TO);

    expect(first?.fuels).not.toHaveProperty('tidal');
    expect(first?.fuels.wind).toBe(46);
  });
});
