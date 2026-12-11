import { EnergyMixResponseSchema } from '@ev/shared';
import { Logger } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { runCli } from '../../test/run-cli';
import { UpstreamUnavailableError } from '../energy/upstream-unavailable.error';

describe('ev mix', () => {
  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  it('prints the mix as a table', async () => {
    const { output } = await runCli(['mix']);

    expect(output.stdout).toContain('2026-12-10 ★');
    expect(output.stdout).toMatch(/Clean energy\S*\s*│\s*\S*59\.4 %/);
    expect(output.stderr).toBe('');
    expect(output.exitCode).toBeUndefined();
  });

  it('prints the API response with --json', async () => {
    const { output } = await runCli(['mix', '--json']);

    const mix = EnergyMixResponseSchema.parse(JSON.parse(output.stdout));
    expect(mix.cleanestDate).toBe('2026-12-10');
    expect(mix.days.map((day) => day.cleanShare)).toEqual([59.39, 66.7, 56.29]);
  });

  it('exits with 3 and an error on stderr when the API is unavailable', async () => {
    const { output } = await runCli(['mix'], () => Promise.reject(new UpstreamUnavailableError()));

    expect(output.stdout).toBe('');
    expect(output.stderr).toContain('The Carbon Intensity API is unavailable');
    expect(output.stderr).toContain('UPSTREAM_UNAVAILABLE');
    expect(output.exitCode).toBe(3);
  });

  it('exits with 4 and a generic message on an unexpected error', async () => {
    const { output } = await runCli(['mix'], () => Promise.reject(new Error('secret details')));

    expect(output.stderr).toContain('Unexpected error.');
    expect(output.stderr).not.toContain('secret details');
    expect(output.exitCode).toBe(4);
  });
});
