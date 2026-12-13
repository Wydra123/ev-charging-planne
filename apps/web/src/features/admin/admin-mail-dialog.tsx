import { type AdminUser, NO_SHOW_BLOCK_DAYS, NO_SHOW_LIMIT, NO_SHOW_PERIOD_DAYS } from '@ev/shared';
import { Send } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@/shared/ui/dialog';

import { fullName } from './admin-reservations';
import { sendRefusal, useSendEmail } from './use-send-email';

/** The design's ready messages; „custom” starts empty. */
export const MAIL_TEMPLATES = ['custom', 'noShow', 'outage'] as const;
export type MailTemplate = (typeof MAIL_TEMPLATES)[number];

/** Who gets the message. */
export type MailRecipient = Pick<AdminUser, 'id' | 'email' | 'firstName' | 'lastName'>;

/** What „Wyślij e-mail” was opened for: the recipient and the template picked at first. */
export interface MailRequest {
  recipient: MailRecipient;
  template: MailTemplate;
}

const FIELD =
  'w-full rounded-[10px] border border-input bg-surface px-3 text-[15px] text-ink placeholder:text-muted-foreground';

/**
 * „Wyślij e-mail” (design `Admin`): a message from the admin to one account, from a template or
 * written anew. Open while `request` is set; `onClose` clears it.
 */
export function AdminMailDialog({
  request,
  onClose,
}: {
  request: MailRequest | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      {request && (
        // A new recipient starts from their template, not from the last message's text.
        <MailForm key={request.recipient.id} request={request} onSent={onClose} />
      )}
    </Dialog>
  );
}

function MailForm({ request, onSent }: { request: MailRequest; onSent: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const send = useSendEmail();
  const filled = (template: MailTemplate) =>
    template === 'custom'
      ? { subject: '', body: '' }
      : {
          subject: t(`admin.mail.templates.${template}.subject`),
          body: t(`admin.mail.templates.${template}.body`, {
            limit: NO_SHOW_LIMIT,
            days: NO_SHOW_PERIOD_DAYS,
            blockDays: NO_SHOW_BLOCK_DAYS,
          }),
        };
  const [template, setTemplate] = useState(request.template);
  const [message, setMessage] = useState(() => filled(request.template));
  const name = fullName(request.recipient);
  const ready = message.subject.trim() !== '' && message.body.trim() !== '';
  const disabled = !ready || send.isPending;

  const submit = () =>
    send.mutate(
      { userId: request.recipient.id, message },
      {
        onSuccess: () => {
          toast.success(t('admin.mail.sent', { name, subject: message.subject.trim() }));
          onSent();
        },
      },
    );

  return (
    <DialogContent>
      <DialogTitle>{t('admin.mail.title')}</DialogTitle>
      <DialogDescription className="rounded-[10px] bg-chip px-3 py-2.5 text-sm [overflow-wrap:anywhere]">
        {t('admin.mail.to')} <strong>{name}</strong> &lt;{request.recipient.email}&gt;
      </DialogDescription>
      <form
        className="flex flex-col gap-3.5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!disabled) {
            submit();
          }
        }}
      >
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t('admin.mail.template')}
          <select
            value={template}
            onChange={(event) => {
              const picked = MAIL_TEMPLATES.find((each) => each === event.target.value) ?? 'custom';
              setTemplate(picked);
              setMessage(filled(picked));
            }}
            className={`${FIELD} min-h-11 font-medium`}
          >
            {MAIL_TEMPLATES.map((each) => (
              <option key={each} value={each}>
                {t(`admin.mail.templates.${each}.label`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t('admin.mail.subject')}
          <input
            type="text"
            value={message.subject}
            maxLength={150}
            onChange={(event) => setMessage({ ...message, subject: event.target.value })}
            className={`${FIELD} min-h-11 font-normal`}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t('admin.mail.body')}
          <textarea
            value={message.body}
            maxLength={5000}
            rows={7}
            aria-describedby={`${id}-hint`}
            onChange={(event) => setMessage({ ...message, body: event.target.value })}
            className={`${FIELD} py-2.5 font-normal leading-normal`}
          />
        </label>
        <p id={`${id}-hint`} className="text-[13px] text-muted-foreground">
          {t('admin.mail.hint')}
        </p>
        {send.isError && (
          <p
            role="alert"
            className="rounded-[10px] border border-err-bd bg-err-bg px-3 py-2.5 text-sm text-err-ink"
          >
            {t(`admin.mail.refusal.${sendRefusal(send.error)}`)}
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" size="sm">
              {t('admin.mail.cancel')}
            </Button>
          </DialogClose>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            aria-disabled={disabled}
            className="aria-disabled:opacity-50"
          >
            <Send aria-hidden="true" />
            {t('admin.mail.send')}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
