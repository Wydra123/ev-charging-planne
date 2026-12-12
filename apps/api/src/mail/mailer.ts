/** One e-mail: always both an HTML and a plain-text body, for clients that show only text. */
export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/**
 * Sends e-mail (D-191). Inject it instead of a concrete mailer: production sends through Resend,
 * an environment without a key only logs, and tests use {@link FakeMailer}.
 */
export abstract class Mailer {
  /** Whether messages really leave; the admin panel says when they are only logged (D-205). */
  readonly delivers: boolean = true;

  /** @throws MailDeliveryError when the message was not accepted for delivery. */
  abstract send(message: MailMessage): Promise<void>;
}

/** The mail service did not accept a message; whoever sends decides whether to try again. */
export class MailDeliveryError extends Error {
  override readonly name = 'MailDeliveryError';
}
