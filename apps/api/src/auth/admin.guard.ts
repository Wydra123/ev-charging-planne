import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';

import { AdminOnlyError } from './auth.errors';
import type { AuthenticatedRequest } from './session.guard';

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
