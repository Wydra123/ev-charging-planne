import { Module } from '@nestjs/common';

import { APP_CONFIG, type AppConfig } from '../common/config/app-config';
import { AuthCoreModule } from './auth-core.module';
import { AuthController } from './auth.controller';
import { SESSION_COOKIE_SECURE } from './auth.tokens';
import { MeController } from './me.controller';

@Module({
  imports: [AuthCoreModule],
  controllers: [AuthController, MeController],
  providers: [
    {
      provide: SESSION_COOKIE_SECURE,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => config.NODE_ENV === 'production',
    },
  ],
})
export class AuthModule {}
