import { MailDeliveryError, Mailer, type MailMessage } from './mailer';

/** Keeps sent messages in memory, for tests; can be told to fail. */
export class FakeMailer extends Mailer {
  readonly sent: MailMessage[] = [];
  private failuresLeft = 0;

  /** The next `count` messages fail with {@link MailDeliveryError} and are not kept. */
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
