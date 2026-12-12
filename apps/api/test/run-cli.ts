import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

import { CommandTestFactory } from 'nest-commander-testing';
import { vi } from 'vitest';

import { CLI_CONFIG_PATH, CLI_INTERACTIVE, CLI_PASSWORD } from '../src/cli/cli-config';
import { CliModule } from '../src/cli/cli.module';
import { CliOutput } from '../src/cli/cli-output';
import { Clock, FixedClock } from '../src/common/clock';
import { DATABASE_CONFIG } from '../src/common/config/app-config';
import { DRIZZLE, type Database } from '../src/database/database.tokens';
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

export interface CliRunOptions {
  /** Database for commands that need one; without it the pool points nowhere and stays unused. */
  database?: Database;
  /** Path of the CLI config file (session token); by default a file that does not exist yet. */
  configPath?: string;
  now?: string;
  /**
   * Answers to the prompts, in question order (as `CommandTestFactory.setAnswers` takes them).
   * Given, the CLI runs as in a terminal; otherwise it has no terminal and must not prompt.
   */
  answers?: unknown[];
  /** What `EV_PASSWORD` would hold; unset by default. */
  password?: string;
}

/**
 * Runs `ev <args>` at 2026-12-09T13:40Z (or `now`) with the 2026-12-09 fixture (or
 * `fetchGeneration`) in place of the Carbon Intensity API. Nothing is read from the environment.
 */
export async function runCli(
  args: string[],
  fetchGeneration: () => Promise<GenerationSlot[]> = () => Promise.resolve(loadGenerationFixture()),
  options: CliRunOptions = {},
): Promise<CliRun> {
  const output = new RecordingOutput();
  let commanderExitCode: number | undefined;
  // Commander exits the process itself on invalid arguments; stop it there and keep the code.
  const exit = vi.spyOn(process, 'exit').mockImplementation((code) => {
    commanderExitCode = Number(code);
    throw new ProcessExit();
  });

  try {
    const builder = CommandTestFactory.createTestingCommand(
      { imports: [CliModule] },
      {
        serviceErrorHandler: (error) => {
          if (!(error instanceof ProcessExit)) throw error;
        },
        outputConfiguration: { writeErr: (text) => (output.stderr += text) },
      },
    )
      .overrideProvider(DATABASE_CONFIG)
      // Never connected to: the pool opens a connection only on the first query.
      .useValue({ DATABASE_URL: 'postgres://cli-test@127.0.0.1:1/none' })
      .overrideProvider(CLI_CONFIG_PATH)
      .useValue(options.configPath ?? join(tmpdir(), `ev-cli-test-${randomUUID()}`, 'config.json'))
      .overrideProvider(CLI_PASSWORD)
      .useValue(options.password ?? null)
      .overrideProvider(CLI_INTERACTIVE)
      .useValue(options.answers !== undefined)
      .overrideProvider(Clock)
      .useValue(new FixedClock(options.now ?? '2026-12-09T13:40:00Z'))
      .overrideProvider(CarbonIntensityClient)
      .useValue({ fetchGeneration })
      .overrideProvider(CliOutput)
      .useValue(output);
    if (options.database) {
      builder.overrideProvider(DRIZZLE).useValue(options.database);
    }
    const app = await builder.compile();
    // A static setting of the factory: reset on every run so answers do not leak between tests.
    CommandTestFactory.setAnswers(options.answers ?? []);

    await CommandTestFactory.run(app, args);
  } finally {
    exit.mockRestore();
  }
  return { output, commanderExitCode };
}
