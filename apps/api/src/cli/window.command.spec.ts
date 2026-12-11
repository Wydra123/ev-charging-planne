import { BestWindowResponseSchema } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { runCli } from '../../test/run-cli';
import { UpstreamUnavailableError } from '../energy/upstream-unavailable.error';

describe('ev window', () => {
  it('prints the cleanest window with a sparkline of the forecast', async () => {
    const { output } = await runCli(['window', '--hours', '3']);

    expect(output.stdout).toContain('Cleanest 3-hour window: ');
    expect(output.stdout).toContain('2026-12-10 03:00–06:00 UTC');
    expect(output.stdout).toContain('79.2 %');
    // 48 hourly bars from 14:00 on 9 Dec to 14:00 on 11 Dec.
    expect(output.stdout).toContain('2026-12-09 14:00 UTC → 2026-12-11 14:00 UTC');
    expect(output.stdout).toMatch(/[▁▂▃▄▅▆▇█]/);
    expect(output.stderr).toBe('');
    expect(output.exitCode).toBeUndefined();
  });

  it('prints the API response with --json', async () => {
    const { output } = await runCli(['window', '--hours', '4', '--json']);

    expect(BestWindowResponseSchema.parse(JSON.parse(output.stdout)).window).toEqual({
      start: '2026-12-10T02:30:00.000Z',
      end: '2026-12-10T06:30:00.000Z',
      hours: 4,
      cleanShare: 77.93,
    });
  });

  it.each(['0', '7', '1.5', 'abc'])('exits with 1 for --hours %s', async (hours) => {
    const { output } = await runCli(['window', '--hours', hours]);

    expect(output.stdout).toBe('');
    expect(output.stderr).toContain('Invalid input: hours:');
    expect(output.exitCode).toBe(1);
  });

  it('exits with 1 when --hours is missing', async () => {
    const { output, commanderExitCode } = await runCli(['window']);

    expect(output.stderr).toContain("required option '--hours <hours>' not specified");
    expect(commanderExitCode).toBe(1);
  });

  it('exits with 3 when the API is unavailable', async () => {
    const { output } = await runCli(['window', '--hours', '2'], () =>
      Promise.reject(new UpstreamUnavailableError()),
    );

    expect(output.stderr).toContain('UPSTREAM_UNAVAILABLE');
    expect(output.exitCode).toBe(3);
  });

  it('exits with 3 when no window fits the forecast', async () => {
    const { output } = await runCli(['window', '--hours', '1'], () => Promise.resolve([]));

    expect(output.stderr).toContain('INSUFFICIENT_DATA');
    expect(output.exitCode).toBe(3);
  });
});
