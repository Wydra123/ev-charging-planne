import { Logger } from '@nestjs/common';

import { Mailer, type MailMessage } from './mailer';

export class LogMailer extends Mailer {
  override readonly delivers = false;
  private readonly logger = new Logger(LogMailer.name);

  send(message: MailMessage): Promise<void> {
    this.logger.log(`Not sent (no RESEND_API_KEY): "${message.subject}"`);
    return Promise.resolve();
  }
}
