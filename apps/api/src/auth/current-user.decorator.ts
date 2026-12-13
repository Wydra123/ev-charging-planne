import type { Me } from '@ev/shared';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { AuthenticatedRequest } from './session.guard';

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): Me => {
  const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (!user) {
    throw new Error('@CurrentUser() used on a route without SessionGuard.');
  }
  return user;
});

export const OptionalCurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Me | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
