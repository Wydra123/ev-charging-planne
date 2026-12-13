import { ErrorCode } from '@ev/shared';
import { Injectable, Logger } from '@nestjs/common';
import pc from 'picocolors';
import { ZodError } from 'zod';

import { DomainError } from '../common/errors/domain-error';
import { exitCodeFor } from './exit-codes';

export const SIGN_IN_HINT = 'Run `ev login` first.';

@Injectable()
export class CliOutput {
  private readonly logger = new Logger(CliOutput.name);

  print(text: string): void {
    this.writeStdout(`${text}\n`);
  }

  fail(error: unknown, hint = defaultHint(error)): void {
    if (error instanceof DomainError) {
      this.writeStderr(`${pc.red('Error:')} ${error.message} ${pc.dim(`(${error.code})`)}\n`);
    } else if (error instanceof ZodError) {
      const issues = error.issues.map(
        (issue) => `${issue.path.map(String).join('.')}: ${issue.message}`,
      );
      this.writeStderr(`${pc.red('Invalid input:')} ${issues.join('; ')}\n`);
    } else {
      this.logger.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
      this.writeStderr(`${pc.red('Error:')} Unexpected error.\n`);
    }
    if (hint) {
      this.writeStderr(`${pc.dim(hint)}\n`);
    }
    this.setExitCode(exitCodeFor(error));
  }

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

function defaultHint(error: unknown): string | undefined {
  return error instanceof DomainError && error.code === ErrorCode.UNAUTHENTICATED
    ? SIGN_IN_HINT
    : undefined;
}
