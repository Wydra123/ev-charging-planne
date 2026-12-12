import { Module } from '@nestjs/common';

import { AuthService } from './auth.service';
import { OptionalSessionGuard, SessionGuard } from './session.guard';
import { SessionsRepository } from './sessions.repository';
import { UsersRepository } from './users.repository';

/**
 * Accounts and sessions without HTTP (D-143): what the CLI (D-145) and other modules' guarded
 * routes need. It does not read the app config, which the CLI does not have.
 */
@Module({
  providers: [UsersRepository, SessionsRepository, AuthService, SessionGuard, OptionalSessionGuard],
  exports: [AuthService, SessionGuard, OptionalSessionGuard],
})
export class AuthCoreModule {}
