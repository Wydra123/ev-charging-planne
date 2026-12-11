import { ApiResponse, type ApiResponseExamples } from '@nestjs/swagger';

import { toErrorReply } from './all-exceptions.filter';
import { ErrorResponseDto } from './error-response.dto';

/**
 * Documents an error response with one example per error code. The examples are real exceptions
 * (domain errors, Zod errors) rendered by the same code as the exception filter, so the documented
 * codes, messages and details cannot drift from what the API answers.
 *
 * @throws Error at startup when an example answers with another status, or two share a code.
 */
export function ApiErrorResponse(
  /** HTTP status, e.g. `HttpStatus.CONFLICT`. */
  status: number,
  description: string,
  ...exceptions: unknown[]
): MethodDecorator & ClassDecorator {
  const examples: Record<string, ApiResponseExamples> = {};
  for (const exception of exceptions) {
    const reply = toErrorReply(exception);
    const { code, message } = reply.body.error;
    if (reply.status !== status) {
      throw new Error(`Example ${code} answers ${reply.status}, not ${status}`);
    }
    if (code in examples) {
      throw new Error(`Two examples for ${code}`);
    }
    examples[code] = { summary: message, value: reply.body };
  }
  return ApiResponse({ status, description, type: ErrorResponseDto.Output, examples });
}
