import 'reflect-metadata';

import { Logger } from '@nestjs/common';
import { CommandFactory } from 'nest-commander';

import { CliModule } from './cli/cli.module';
import { exitCodeFor } from './cli/exit-codes';

// Nest logs only errors, which go to stderr, so the `--json` output on stdout stays parseable.
CommandFactory.run(CliModule, { logger: ['error'] }).catch((error: unknown) => {
  // Commands report their own errors through CliOutput; this catches failures while starting up.
  Logger.error(error instanceof Error ? (error.stack ?? error.message) : String(error), 'CLI');
  process.exitCode = exitCodeFor(error);
});
