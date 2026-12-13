import { ApiResponse, type ApiResponseExamples } from '@nestjs/swagger';

import { toErrorReply } from './all-exceptions.filter';
import { ErrorResponseDto } from './error-response.dto';

export function ApiErrorResponse(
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
