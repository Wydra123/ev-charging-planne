import 'reflect-metadata';

import { Logger } from '@nestjs/common';
import { CommandFactory } from 'nest-commander';

import { CliModule } from './cli/cli.module';
import { exitCodeFor } from './cli/exit-codes';

CommandFactory.run(CliModule, { logger: ['error'] }).catch((error: unknown) => {
  Logger.error(error instanceof Error ? (error.stack ?? error.message) : String(error), 'CLI');
  process.exitCode = exitCodeFor(error);
});
