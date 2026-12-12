import { COLOR, DISPLAY_FONT, escapeHtml, FONT, logoHtml, MONO_FONT } from './email-style';
import type { MailMessage } from './mailer';

/** A short e-mail in the app's look: a badge, a heading, paragraphs, details and one link. */
export interface NoticeEmailInput {
  subject: string;
  /** The label in the header, e.g. „Rezerwacja anulowana”. */
  badge: string;
  heading: string;
  /** Plain text; a line break inside a paragraph is kept. */
  paragraphs: string[];
  details?: { label: string; value: string; mono?: boolean }[];
  action?: { href: string; label: string };
}

const FOOTER = 'EV Charging Planner · czas UK (Europe/London)';

/**
 * A notice e-mail as HTML and as plain text (D-191), in the layout of the reminder (design
 * `Email`). Every value is escaped, so text typed by people (names, an admin's message) is safe.
 */
export function noticeEmail(input: NoticeEmailInput): Omit<MailMessage, 'to'> {
  const details = input.details ?? [];
  const text = [
    input.heading,
    '',
    ...input.paragraphs.flatMap((paragraph) => [paragraph, '']),
    ...(details.length > 0
      ? [...details.map((detail) => `${detail.label}: ${detail.value}`), '']
      : []),
    ...(input.action ? [`${input.action.label}: ${input.action.href}`, ''] : []),
    FOOTER,
    '',
  ].join('\n');

  const e = escapeHtml;
  const paragraph = (value: string) =>
    `<p style="margin:12px 0 0">${e(value).replaceAll('\n', '<br>')}</p>`;
  const detailRows = details
    .map((detail, index) => {
      const border = index === details.length - 1 ? '' : `border-bottom:1px solid ${COLOR.line};`;
      const value = detail.mono
        ? `<span style="font-family:${MONO_FONT};font-weight:500">${e(detail.value)}</span>`
        : e(detail.value);
      return (
        `<tr><td style="padding:12px 16px 12px 0;${border}color:${COLOR.muted};font-size:14px;white-space:nowrap;vertical-align:top">${e(detail.label)}</td>` +
        `<td style="padding:12px 0;${border}font-weight:600">${value}</td></tr>`
      );
    })
    .join('\n');
  const detailsBlock =
    details.length === 0
      ? ''
      : `<tr><td style="padding:12px 28px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:4px 18px;border-radius:14px;background:${COLOR.soft}">
${detailRows}
</table>
</td></tr>`;
  const actionBlock = input.action
    ? `<tr><td style="padding:24px 28px 0">
<a href="${e(input.action.href)}" style="display:inline-block;min-width:200px;padding:14px 18px;border-radius:12px;text-align:center;text-decoration:none;font-weight:700;background:${COLOR.ink};color:#FFFFFF;border:1px solid ${COLOR.ink}">${e(input.action.label)}</a>
</td></tr>`
    : '';

  const html = `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${e(input.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${COLOR.page}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR.page}">
<tr><td align="center" style="padding:32px 12px 48px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;border-collapse:separate;background:${COLOR.card};border:1px solid ${COLOR.line};border-radius:18px;overflow:hidden;font-family:${FONT};font-size:16px;line-height:1.5;color:${COLOR.ink}">
<tr><td style="padding:18px 28px;background:${COLOR.ink};color:#FFFFFF">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-family:${DISPLAY_FONT};font-size:17px;font-weight:600;color:#FFFFFF">${logoHtml()}&nbsp; EV Charging Planner</td>
<td align="right"><span style="display:inline-block;padding:3px 10px;border-radius:999px;background:${COLOR.cta};color:${COLOR.ink};font-size:12px;font-weight:700">${e(input.badge)}</span></td>
</tr></table>
</td></tr>
<tr><td style="padding:28px 28px 0">
<h1 style="margin:0;font-family:${DISPLAY_FONT};font-size:28px;line-height:1.2;font-weight:600">${e(input.heading)}</h1>
${input.paragraphs.map(paragraph).join('\n')}
</td></tr>
${detailsBlock}
${actionBlock}
<tr><td style="padding:24px 28px 0"></td></tr>
<tr><td style="padding:18px 28px 22px;background:${COLOR.soft};border-top:1px solid ${COLOR.line};font-size:13px;color:${COLOR.muted}">
<p style="margin:0">${FOOTER}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`;

  return { subject: input.subject, html, text };
}
