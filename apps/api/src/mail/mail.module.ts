import { Module } from '@nestjs/common';

import { APP_CONFIG, type AppConfig } from '../common/config/app-config';
import { LogMailer } from './log.mailer';
import { Mailer } from './mailer';
import { ResendMailer } from './resend.mailer';

/**
 * The {@link Mailer}: Resend when `RESEND_API_KEY` is set, otherwise one that only logs (D-191).
 * Without the HTTP app's config at all — the CLI and tests, which book through the same service —
 * it only logs too (D-225).
 */
@Module({
  providers: [
    {
      provide: Mailer,
      inject: [{ token: APP_CONFIG, optional: true }],
      useFactory: (config: AppConfig | undefined): Mailer =>
        config?.RESEND_API_KEY
          ? new ResendMailer({ apiKey: config.RESEND_API_KEY, from: config.MAIL_FROM })
          : new LogMailer(),
    },
  ],
  exports: [Mailer],
})
export class MailModule {}
