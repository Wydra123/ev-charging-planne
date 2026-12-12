import { Command, CommandRunner } from 'nest-commander';

import { AuthService } from '../auth/auth.service';
import { CliOutput } from './cli-output';
import { CliSessionStore } from './session-store';

/** `ev logout`: ends the session in the database and forgets its token (D-145). */
@Command({ name: 'logout', description: 'Sign out' })
export class LogoutCommand extends CommandRunner {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: CliSessionStore,
    private readonly output: CliOutput,
  ) {
    super();
  }

  async run(): Promise<void> {
    try {
      const token = await this.sessions.read();
      if (!token) {
        this.output.print('Not signed in.');
        return;
      }
      await this.auth.logout(token);
      await this.sessions.clear();
      this.output.print('Signed out.');
    } catch (error) {
      this.output.fail(error);
    }
  }
}
