import { Module } from '@nestjs/common';

import { ActivityModule } from '../activity/activity.module';
import { AuthService } from './auth.service';
import { OptionalSessionGuard, SessionGuard } from './session.guard';
import { SessionsRepository } from './sessions.repository';
import { UsersRepository } from './users.repository';

/**
 * Accounts and sessions without HTTP (D-143): what the CLI (D-145) and other modules' guarded
 * routes need. It does not read the app config, which the CLI does not have.
 */
@Module({
  // Sign-ins and new accounts go to the admin's activity log (D-203).
  imports: [ActivityModule],
  providers: [UsersRepository, SessionsRepository, AuthService, SessionGuard, OptionalSessionGuard],
  exports: [AuthService, SessionGuard, OptionalSessionGuard],
})
export class AuthCoreModule {}
