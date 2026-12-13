export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export abstract class Mailer {
  readonly delivers: boolean = true;

  abstract send(message: MailMessage): Promise<void>;
}

export class MailDeliveryError extends Error {
  override readonly name = 'MailDeliveryError';
}
