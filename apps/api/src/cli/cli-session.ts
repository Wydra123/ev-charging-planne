import type { Me } from '@ev/shared';
import { Injectable } from '@nestjs/common';

import { AuthService } from '../auth/auth.service';
import { CliSessionStore } from './session-store';

@Injectable()
export class CliSession {
  constructor(
    private readonly store: CliSessionStore,
    private readonly auth: AuthService,
  ) {}

  async user(): Promise<Me> {
    return this.auth.authenticate(await this.store.read());
  }
}
