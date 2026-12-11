import { ErrorCode, type ErrorResponse } from '@ev/shared';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { ZodValidationException } from 'nestjs-zod';
import { ZodError } from 'zod';

import { DomainError } from './domain-error';
import { ERROR_HTTP_STATUS } from './error-http-status';

export interface ErrorReply {
  status: number;
  body: ErrorResponse;
}

/**
 * Turns every exception into `{ "error": { code, message, details? } }` (D-31).
 * Unexpected errors become a generic 500; their message and stack go only to the server log.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const reply = toErrorReply(exception);

    if (reply.body.error.code === ErrorCode.INTERNAL_ERROR) {
      this.logger.error(
        exception instanceof Error ? (exception.stack ?? exception.message) : exception,
      );
    }

    const response = host.switchToHttp().getResponse<unknown>();
    this.httpAdapterHost.httpAdapter.reply(response, reply.body, reply.status);
  }
}

/** The HTTP reply for any exception; also builds the error examples of the OpenAPI document. */
export function toErrorReply(exception: unknown): ErrorReply {
  if (exception instanceof DomainError) {
    return errorReply(
      ERROR_HTTP_STATUS[exception.code],
      exception.code,
      exception.message,
      exception.details,
    );
  }

  if (exception instanceof ZodError) {
    return validationErrorReply(exception);
  }

  // Thrown by ZodValidationPipe for an invalid DTO; it wraps the ZodError, so unwrap it to give
  // DTO errors the same `details.issues` as any other validation error.
  if (exception instanceof ZodValidationException) {
    const zodError = exception.getZodError();
    if (zodError instanceof ZodError) {
      return validationErrorReply(zodError);
    }
  }

  // Exceptions raised by Nest itself, e.g. an unknown route (404) or a malformed JSON body (400).
  if (exception instanceof HttpException) {
    const status: HttpStatus = exception.getStatus();
    if (status === HttpStatus.NOT_FOUND) {
      return errorReply(status, ErrorCode.NOT_FOUND, exception.message);
    }
    if (status < HttpStatus.INTERNAL_SERVER_ERROR) {
      return errorReply(status, ErrorCode.VALIDATION_ERROR, exception.message);
    }
  }

  return errorReply(
    HttpStatus.INTERNAL_SERVER_ERROR,
    ErrorCode.INTERNAL_ERROR,
    'Internal server error',
  );
}

function validationErrorReply(error: ZodError): ErrorReply {
  const issues = error.issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    message: issue.message,
  }));
  return errorReply(
    HttpStatus.BAD_REQUEST,
    ErrorCode.VALIDATION_ERROR,
    'Request validation failed',
    {
      issues,
    },
  );
}

function errorReply(
  status: number,
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
): ErrorReply {
  return { status, body: { error: details ? { code, message, details } : { code, message } } };
}
