import type { IncomingMessage } from 'node:http';

import type { Me } from '@ev/shared';
import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';

import { AuthService } from './auth.service';
import { readCookie, SESSION_COOKIE_NAME } from './session-cookie';

export interface AuthenticatedRequest extends IncomingMessage {
  user?: Me;
}

export function sessionTokenOf(request: IncomingMessage): string | undefined {
  return readCookie(request.headers.cookie, SESSION_COOKIE_NAME);
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    request.user = await this.auth.authenticate(sessionTokenOf(request));
    return true;
  }
}

@Injectable()
export class OptionalSessionGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    request.user = await this.auth.findSignedIn(sessionTokenOf(request));
    return true;
  }
}
