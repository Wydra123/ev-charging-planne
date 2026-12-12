import { LoginRequestSchema } from '@ev/shared';
import { Inject } from '@nestjs/common';
import { Command, CommandRunner, InquirerService, Option } from 'nest-commander';
import pc from 'picocolors';

import { AuthService } from '../auth/auth.service';
import { CLI_INTERACTIVE, CLI_PASSWORD } from './cli-config';
import { CliOutput } from './cli-output';
import { formatInstant } from './format-time';
import { LOGIN_QUESTIONS, type LoginAnswers } from './login.questions';
import { MissingLoginInputError } from './login.errors';
import { CliSessionStore } from './session-store';

interface LoginOptions {
  email?: string;
}

/**
 * `ev login [--email <e-mail>]`: signs in with the same service as `POST /api/auth/login` and keeps
 * the session token in the CLI config file (D-145, D-153). The password comes from `EV_PASSWORD`
 * or a hidden prompt.
 */
@Command({ name: 'login', description: 'Sign in (password from EV_PASSWORD or a prompt)' })
export class LoginCommand extends CommandRunner {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: CliSessionStore,
    private readonly inquirer: InquirerService,
    @Inject(CLI_INTERACTIVE) private readonly interactive: boolean,
    @Inject(CLI_PASSWORD) private readonly envPassword: string | null,
    private readonly output: CliOutput,
  ) {
    super();
  }

  async run(_params: string[], options: LoginOptions = {}): Promise<void> {
    try {
      // The API's schema: the e-mail is normalised the same way, a wrong shape exits with 1.
      const credentials = LoginRequestSchema.parse(await this.collectCredentials(options));
      const previous = await this.sessions.read();
      const { user, session } = await this.auth.login(credentials);
      await this.sessions.save(session.token);
      // Signing in again replaces the session, so the old one should not stay valid for 30 days.
      if (previous && previous !== session.token) {
        await this.auth.logout(previous);
      }
      this.output.print(
        `${pc.green('Signed in as')} ${user.firstName} (${user.email}) until ` +
          `${formatInstant(session.expiresAt.toISOString())}.`,
      );
    } catch (error) {
      this.output.fail(error);
    }
  }

  private async collectCredentials(options: LoginOptions): Promise<LoginAnswers> {
    const given: Partial<LoginAnswers> = {
      ...(options.email !== undefined && { email: options.email }),
      ...(this.envPassword !== null && { password: this.envPassword }),
    };
    if (given.email !== undefined && given.password !== undefined) {
      return { email: given.email, password: given.password };
    }
    if (!this.interactive) {
      throw new MissingLoginInputError(given.email === undefined, given.password === undefined);
    }
    return this.inquirer.ask<LoginAnswers>(LOGIN_QUESTIONS, given);
  }

  @Option({ flags: '--email <email>', description: 'the e-mail of your account' })
  parseEmail(value: string): string {
    return value;
  }
}
