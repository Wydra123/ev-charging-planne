import type { ErrorCode } from '@ev/shared';

/**
 * Base class for expected business errors. Services throw subclasses; the HTTP exception filter
 * and the CLI translate `code` into a status code or an exit code, each in one place (D-31).
 */
export abstract class DomainError extends Error {
  abstract readonly code: ErrorCode;

  constructor(
    message: string,
    /** Extra data for the client, e.g. the conflicting time range. Never internal details. */
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = new.target.name;
  }
}
