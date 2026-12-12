import { Module } from '@nestjs/common';

import { APP_CONFIG, type AppConfig } from '../common/config/app-config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SESSION_COOKIE_SECURE } from './auth.tokens';
import { MeController } from './me.controller';
import { SessionGuard } from './session.guard';
import { SessionsRepository } from './sessions.repository';
import { UsersRepository } from './users.repository';

/** Accounts and sessions (D-143). */
@Module({
  controllers: [AuthController, MeController],
  providers: [
    UsersRepository,
    SessionsRepository,
    AuthService,
    SessionGuard,
    {
      provide: SESSION_COOKIE_SECURE,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => config.NODE_ENV === 'production',
    },
  ],
  // Other modules protect their routes with the guard (reservations, D-144).
  exports: [AuthService, SessionGuard],
})
export class AuthModule {}
