import type { ChargerScreen, ErrorCode } from '@ev/shared';
import { act, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CHARGERS } from '@/test/chargers';
import { apiUrl, server } from '@/test/msw-server';
import { renderAppAt } from '@/test/render';

/** 18:51:48 UK time: 3 min 12 s before the code changes at 18:55. */
const NOW = new Date('2026-12-09T18:51:48Z');

const LONDON = CHARGERS.find((charger) => charger.code === 'LDN-01');
if (!LONDON) {
  throw new Error('No charger LDN-01');
}

/** Answers `GET /api/chargers/:id/screen` with the next of `answers` each time. */
function serveScreen(...answers: (ChargerScreen | Response)[]) {
  let request = 0;
  server.use(
    http.get(apiUrl('/api/chargers/:id/screen'), () => {
      const answer = answers[Math.min(request, answers.length - 1)];
      request += 1;
      return answer instanceof Response ? answer : HttpResponse.json(answer);
    }),
  );
}

function apiError(status: number, code: ErrorCode): Response {
  return HttpResponse.json({ error: { code, message: 'Refused.' } }, { status });
}

describe('ChargerScreenPage', () => {
  beforeEach(() => {
    // The countdown ticks each second on its own interval.
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the charger’s arrival code and counts down to the next one, then shows it', async () => {
    serveScreen(
      { chargerCode: 'LDN-01', code: '0482', validUntil: '2026-12-09T18:55:00.000Z' },
      { chargerCode: 'LDN-01', code: '7731', validUntil: '2026-12-09T19:00:00.000Z' },
    );
    renderAppAt(`/chargers/${LONDON.id}/screen`);

    expect(await screen.findByText('0482')).toBeVisible();
    expect(screen.getByText('LDN-01')).toBeVisible();
    expect(screen.getByText('Nowy kod za 3:12')).toBeVisible();
    expect(document.title).toBe('Ekran ładowarki LDN-01 · EV Charging Planner');

    act(() => {
      vi.advanceTimersByTime(12_000);
    });
    expect(screen.getByText('Nowy kod za 3:00')).toBeVisible();

    act(() => {
      vi.advanceTimersByTime(180_000);
    });

    expect(await screen.findByText('7731')).toBeVisible();
    expect(screen.getByText('Nowy kod za 5:00')).toBeVisible();
  });

  it.each<[ErrorCode, number]>([
    ['NOT_FOUND', 404],
    ['VALIDATION_ERROR', 400],
  ])('says there is no such charger for %s', async (code, status) => {
    serveScreen(apiError(status, code));
    renderAppAt('/chargers/LDN-01/screen');

    expect(await screen.findByRole('alert')).toHaveTextContent('Nie ma takiej ładowarki.');
  });

  it('offers to try again when the screen does not respond', async () => {
    serveScreen(apiError(500, 'INTERNAL_ERROR'), {
      chargerCode: 'LDN-01',
      code: '0482',
      validUntil: '2026-12-09T18:55:00.000Z',
    });
    const { user } = renderAppAt(`/chargers/${LONDON.id}/screen`);

    expect(await screen.findByRole('alert')).toHaveTextContent('Ekran ładowarki nie odpowiada.');
    await user.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }));

    expect(await screen.findByText('0482')).toBeVisible();
  });
});
