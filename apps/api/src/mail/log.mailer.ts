import { Logger } from '@nestjs/common';

import { Mailer, type MailMessage } from './mailer';

/**
 * Stands in for a real mailer where no `RESEND_API_KEY` is set (local development, previews): it
 * only logs that a message would go out. The address is left out of the log, as personal data.
 */
export class LogMailer extends Mailer {
  override readonly delivers = false;
  private readonly logger = new Logger(LogMailer.name);

  send(message: MailMessage): Promise<void> {
    this.logger.log(`Not sent (no RESEND_API_KEY): "${message.subject}"`);
    return Promise.resolve();
  }
}
