import { stripVTControlCharacters } from 'node:util';

import { CommandTestFactory } from 'nest-commander-testing';
import { vi } from 'vitest';

import { CliModule } from '../src/cli/cli.module';
import { CliOutput } from '../src/cli/cli-output';
import { Clock, FixedClock } from '../src/common/clock';
import { CarbonIntensityClient } from '../src/energy/carbon-intensity.client';
import type { GenerationSlot } from '../src/energy/domain/generation-slot';
import { loadGenerationFixture } from './fixtures/generation-fixture';

/**
 * CliOutput that records plain text (colors stripped) instead of writing to the process;
 * the error handling stays real.
 */
export class RecordingOutput extends CliOutput {
  stdout = '';
  stderr = '';
  exitCode: number | undefined;

  protected override writeStdout(text: string): void {
    this.stdout += stripVTControlCharacters(text);
  }

  protected override writeStderr(text: string): void {
    this.stderr += stripVTControlCharacters(text);
  }

  protected override setExitCode(code: number): void {
    this.exitCode = code;
  }
}

export interface CliRun {
  output: RecordingOutput;
  /** Code commander passed to `process.exit` after rejecting the arguments (e.g. a missing option). */
  commanderExitCode: number | undefined;
}

class ProcessExit extends Error {}

/**
 * Runs `ev <args>` at 2026-12-09T13:40Z with the 2026-12-09 fixture (or `fetchGeneration`)
 * in place of the Carbon Intensity API.
 */
export async function runCli(
  args: string[],
  fetchGeneration: () => Promise<GenerationSlot[]> = () => Promise.resolve(loadGenerationFixture()),
): Promise<CliRun> {
  const output = new RecordingOutput();
  let commanderExitCode: number | undefined;
  // Commander exits the process itself on invalid arguments; stop it there and keep the code.
  const exit = vi.spyOn(process, 'exit').mockImplementation((code) => {
    commanderExitCode = Number(code);
    throw new ProcessExit();
  });

  try {
    const app = await CommandTestFactory.createTestingCommand(
      { imports: [CliModule] },
      {
        serviceErrorHandler: (error) => {
          if (!(error instanceof ProcessExit)) throw error;
        },
        outputConfiguration: { writeErr: (text) => (output.stderr += text) },
      },
    )
      .overrideProvider(Clock)
      .useValue(new FixedClock('2026-12-09T13:40:00Z'))
      .overrideProvider(CarbonIntensityClient)
      .useValue({ fetchGeneration })
      .overrideProvider(CliOutput)
      .useValue(output)
      .compile();

    await CommandTestFactory.run(app, args);
  } finally {
    exit.mockRestore();
  }
  return { output, commanderExitCode };
}
