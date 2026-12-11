import type { HealthResponse } from '@ev/shared';
import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { apiUrl, server } from '../../test/msw-server';
import { renderWithProviders } from '../../test/render';
import { HealthStatus } from './health-status';

function respondWithHealth(body: HealthResponse): void {
  server.use(http.get(apiUrl('/api/health'), () => HttpResponse.json(body)));
}

/** The whole status line ("DB: ok"); the label and the value are separate text nodes. */
async function findStatusLine(label: 'API' | 'DB'): Promise<HTMLElement | null> {
  return (await screen.findByText(`${label}:`)).closest('p');
}

describe('HealthStatus', () => {
  it('shows API and database as ok', async () => {
    respondWithHealth({ status: 'ok', db: 'ok', version: '1.0.0' });

    renderWithProviders(<HealthStatus />);

    expect(await findStatusLine('API')).toHaveTextContent('API: ok');
    expect(await findStatusLine('DB')).toHaveTextContent('DB: ok');
  });

  it('shows a database error when the API reports degraded', async () => {
    respondWithHealth({ status: 'degraded', db: 'error', version: '1.0.0' });

    renderWithProviders(<HealthStatus />);

    expect(await findStatusLine('DB')).toHaveTextContent('DB: błąd');
  });

  it('shows the API as unavailable when the request fails', async () => {
    server.use(http.get(apiUrl('/api/health'), () => new HttpResponse(null, { status: 500 })));

    renderWithProviders(<HealthStatus />);

    expect(await findStatusLine('API')).toHaveTextContent('API: niedostępne');
    expect(screen.queryByText('DB:')).not.toBeInTheDocument();
  });

  it('shows the API as unavailable when the response has an unexpected shape', async () => {
    server.use(http.get(apiUrl('/api/health'), () => HttpResponse.json({ status: 'up' })));

    renderWithProviders(<HealthStatus />);

    expect(await findStatusLine('API')).toHaveTextContent('API: niedostępne');
  });
});
