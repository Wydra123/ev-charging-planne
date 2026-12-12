import { describe, expect, it } from 'vitest';

import { isTracked } from './traffic.middleware';

describe('isTracked', () => {
  it.each([
    '/api/chargers',
    '/api/reservations/abc/check-in',
    '/api/healthy',
    '/api/documents',
    '/api/administrators',
  ])('counts %s', (path) => {
    expect(isTracked(path)).toBe(true);
  });

  it.each([
    '/api/health',
    '/api/health/live',
    '/api/docs',
    '/api/docs/swagger-ui.css',
    '/api/docs-json',
    '/api/admin/activity',
    '/api/admin/overview',
  ])('leaves out %s', (path) => {
    expect(isTracked(path)).toBe(false);
  });
});
