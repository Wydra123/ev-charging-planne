import type { IncomingMessage } from 'node:http';

import type { Me } from '@ev/shared';
import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';

import { AuthService } from './auth.service';
import { readCookie, SESSION_COOKIE_NAME } from './session-cookie';

/** A request that passed {@link SessionGuard}; `@CurrentUser()` reads `user` from it. */
export interface AuthenticatedRequest extends IncomingMessage {
  user?: Me;
}

/** The session token from the request's cookie, if any. */
export function sessionTokenOf(request: IncomingMessage): string | undefined {
  return readCookie(request.headers.cookie, SESSION_COOKIE_NAME);
}

/**
 * Lets a request through only with a valid session (D-143) and attaches the user to it.
 *
 * @throws UnauthenticatedError (401) otherwise.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    request.user = await this.auth.authenticate(sessionTokenOf(request));
    return true;
  }
}

/**
 * For public routes that only look different to a signed-in user: attaches the user of a valid
 * session and lets every request through. A missing, unknown or expired cookie means "not signed
 * in", not an error, so a stale cookie cannot break a public page (D-154).
 */
@Injectable()
export class OptionalSessionGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    request.user = await this.auth.findSignedIn(sessionTokenOf(request));
    return true;
  }
}
