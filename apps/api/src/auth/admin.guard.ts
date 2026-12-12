import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';

import { AdminOnlyError } from './auth.errors';
import type { AuthenticatedRequest } from './session.guard';

/**
 * Lets through only an admin (D-148). Goes after {@link SessionGuard}, which attaches the user and
 * answers 401 without a session, so a signed-in user without the role gets 403.
 *
 * @throws AdminOnlyError (403) for anyone but an admin.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.user?.role !== 'ADMIN') {
      throw new AdminOnlyError();
    }
    return true;
  }
}
