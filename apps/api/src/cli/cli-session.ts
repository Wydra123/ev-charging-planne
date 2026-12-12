import type { Me } from '@ev/shared';
import { Injectable } from '@nestjs/common';

import { AuthService } from '../auth/auth.service';
import { CliSessionStore } from './session-store';

/** The user the CLI acts for: the one signed in with `ev login` (D-145). */
@Injectable()
export class CliSession {
  constructor(
    private readonly store: CliSessionStore,
    private readonly auth: AuthService,
  ) {}

  /**
   * Checked against the database like the cookie of an HTTP request, so a session that expired or
   * was ended elsewhere no longer works here either.
   *
   * @throws UnauthenticatedError without a saved session, or for an expired or unknown one.
   */
  async user(): Promise<Me> {
    return this.auth.authenticate(await this.store.read());
  }
}
