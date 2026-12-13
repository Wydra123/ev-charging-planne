import { Module } from '@nestjs/common';

import { ActivityModule } from '../activity/activity.module';
import { AuthService } from './auth.service';
import { OptionalSessionGuard, SessionGuard } from './session.guard';
import { SessionsRepository } from './sessions.repository';
import { UsersRepository } from './users.repository';

@Module({
  imports: [ActivityModule],
  providers: [UsersRepository, SessionsRepository, AuthService, SessionGuard, OptionalSessionGuard],
  exports: [AuthService, SessionGuard, OptionalSessionGuard],
})
export class AuthCoreModule {}
