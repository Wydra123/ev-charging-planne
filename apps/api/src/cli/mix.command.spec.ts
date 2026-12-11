import { EnergyMixResponseSchema } from '@ev/shared';
import { Logger } from '@nestjs/common';
import { CommandTestFactory } from 'nest-commander-testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { loadGenerationFixture } from '../../test/fixtures/generation-fixture';
import { Clock, FixedClock } from '../common/clock';
import { CarbonIntensityClient } from '../energy/carbon-intensity.client';
import type { GenerationSlot } from '../energy/domain/generation-slot';
import { UpstreamUnavailableError } from '../energy/upstream-unavailable.error';
import { CliModule } from './cli.module';
import { CliOutput } from './cli-output';

/** CliOutput that records instead of writing to the process; the error handling stays real. */
class RecordingOutput extends CliOutput {
  stdout = '';
  stderr = '';
  exitCode: number | undefined;

  protected override writeStdout(text: string): void {
    this.stdout += text;
  }

  protected override writeStderr(text: string): void {
    this.stderr += text;
  }

  protected override setExitCode(code: number): void {
    this.exitCode = code;
  }
}

/** Runs `ev <args>` with a fixed clock and a stub in place of the Carbon Intensity API. */
async function runCli(
  args: string[],
  fetchGeneration: () => Promise<GenerationSlot[]> = () => Promise.resolve(loadGenerationFixture()),
): Promise<RecordingOutput> {
  const output = new RecordingOutput();
  const app = await CommandTestFactory.createTestingCommand({ imports: [CliModule] })
    .overrideProvider(Clock)
    .useValue(new FixedClock('2026-12-09T13:40:00Z'))
    .overrideProvider(CarbonIntensityClient)
    .useValue({ fetchGeneration })
    .overrideProvider(CliOutput)
    .useValue(output)
    .compile();

  await CommandTestFactory.run(app, args);
  return output;
}

describe('ev mix', () => {
  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  it('prints the mix as a table', async () => {
    const output = await runCli(['mix']);

    expect(output.stdout).toContain('2026-12-10 ★');
    expect(output.stdout).toMatch(/Clean energy\S*\s*│\s*\S*59\.4 %/);
    expect(output.stderr).toBe('');
    expect(output.exitCode).toBeUndefined();
  });

  it('prints the API response with --json', async () => {
    const output = await runCli(['mix', '--json']);

    const mix = EnergyMixResponseSchema.parse(JSON.parse(output.stdout));
    expect(mix.cleanestDate).toBe('2026-12-10');
    expect(mix.days.map((day) => day.cleanShare)).toEqual([59.39, 66.7, 56.29]);
  });

  it('exits with 3 and an error on stderr when the API is unavailable', async () => {
    const output = await runCli(['mix'], () => Promise.reject(new UpstreamUnavailableError()));

    expect(output.stdout).toBe('');
    expect(output.stderr).toContain('The Carbon Intensity API is unavailable');
    expect(output.stderr).toContain('UPSTREAM_UNAVAILABLE');
    expect(output.exitCode).toBe(3);
  });

  it('exits with 4 and a generic message on an unexpected error', async () => {
    const output = await runCli(['mix'], () => Promise.reject(new Error('secret details')));

    expect(output.stderr).toContain('Unexpected error.');
    expect(output.stderr).not.toContain('secret details');
    expect(output.exitCode).toBe(4);
  });
});
