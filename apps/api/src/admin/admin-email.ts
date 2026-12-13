import type { MailMessage } from '../mail/mailer';
import { noticeEmail } from '../mail/notice-email';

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
