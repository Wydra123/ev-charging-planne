import { Injectable, Logger } from '@nestjs/common';
import pc from 'picocolors';

import { DomainError } from '../common/errors/domain-error';
import { exitCodeFor } from './exit-codes';

/**
 * Where commands send their results and errors. Results go to stdout (so `--json` can be piped),
 * errors to stderr together with the exit code (D-31).
 */
@Injectable()
export class CliOutput {
  private readonly logger = new Logger(CliOutput.name);

  print(text: string): void {
    this.writeStdout(`${text}\n`);
  }

  /** Reports a failed command; call it instead of rethrowing (nest-commander would exit with 0). */
  fail(error: unknown): void {
    if (error instanceof DomainError) {
      this.writeStderr(`${pc.red('Error:')} ${error.message} ${pc.dim(`(${error.code})`)}\n`);
    } else {
      this.logger.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
      this.writeStderr(`${pc.red('Error:')} Unexpected error.\n`);
    }
    this.setExitCode(exitCodeFor(error));
  }

  // The only places that touch the process; tests override them to record the output.

  protected writeStdout(text: string): void {
    process.stdout.write(text);
  }

  protected writeStderr(text: string): void {
    process.stderr.write(text);
  }

  protected setExitCode(code: number): void {
    process.exitCode = code;
  }
}
