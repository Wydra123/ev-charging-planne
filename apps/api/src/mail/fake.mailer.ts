import { MailDeliveryError, Mailer, type MailMessage } from './mailer';

export class FakeMailer extends Mailer {
  readonly sent: MailMessage[] = [];
  private failuresLeft = 0;

  failNext(count = 1): void {
    this.failuresLeft = count;
  }

  send(message: MailMessage): Promise<void> {
    if (this.failuresLeft > 0) {
      this.failuresLeft -= 1;
      return Promise.reject(new MailDeliveryError('FakeMailer was told to fail.'));
    }
    this.sent.push(message);
    return Promise.resolve();
  }
}
