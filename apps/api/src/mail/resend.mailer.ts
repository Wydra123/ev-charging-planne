import { z } from 'zod';

import { MailDeliveryError, Mailer, type MailMessage } from './mailer';

export interface ResendMailerOptions {
  apiKey: string;
  /** Sender, e.g. `EV Charging Planner <reminders@example.com>`; its domain must be verified. */
  from: string;
  baseUrl?: string;
  timeoutMs?: number;
}

const DEFAULT_BASE_URL = 'https://api.resend.com';
const DEFAULT_TIMEOUT_MS = 10_000;

// What Resend answers a refused request with, e.g. `{ "statusCode": 422, "message": "…" }`.
const ResendErrorSchema = z.object({ message: z.string() });

/**
 * Sends through Resend's HTTP API (D-191): one POST per message, so no SDK is needed. A refused
 * or failed request throws {@link MailDeliveryError} with Resend's reason, never the key.
 */
export class ResendMailer extends Mailer {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(private readonly options: ResendMailerOptions) {
    super();
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async send(message: MailMessage): Promise<void> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/emails`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.options.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.options.from,
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new MailDeliveryError(`Resend could not be reached: ${describe(error)}`, {
        cause: error,
      });
    }

    if (!response.ok) {
      const reason = ResendErrorSchema.safeParse(await response.json().catch(() => undefined));
      throw new MailDeliveryError(
        `Resend refused the message (HTTP ${response.status})` +
          (reason.success ? `: ${reason.data.message}` : ''),
      );
    }
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
