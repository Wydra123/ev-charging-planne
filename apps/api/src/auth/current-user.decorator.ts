import type { Me } from '@ev/shared';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { AuthenticatedRequest } from './session.guard';

/**
 * The signed-in user, for handlers behind `SessionGuard`. Services receive the plain `Me`, so
 * they stay free of HTTP and usable from the CLI.
 */
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): Me => {
  const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (!user) {
    // A programming error, not a client one: the route is missing @UseGuards(SessionGuard).
    throw new Error('@CurrentUser() used on a route without SessionGuard.');
  }
  return user;
});

/** The signed-in user or `undefined`, for handlers behind `OptionalSessionGuard`. */
export const OptionalCurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Me | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
