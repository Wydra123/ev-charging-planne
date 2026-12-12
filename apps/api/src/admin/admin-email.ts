import type { MailMessage } from '../mail/mailer';
import { noticeEmail } from '../mail/notice-email';

/**
 * An e-mail an admin wrote to a user (D-210): the subject as the heading and the body's paragraphs
 * (split at blank lines) in the app's look. The text is the admin's own, escaped like any input.
 */
export function adminEmail(subject: string, body: string): Omit<MailMessage, 'to'> {
  return noticeEmail({
    subject,
    badge: 'Wiadomość',
    heading: subject,
    paragraphs: body
      .replaceAll('\r\n', '\n')
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean),
  });
}
