import { Mail } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** The envelope of a row (design `Admin`) that opens „Wyślij e-mail” for `name`. */
export function MailButton({ name, onClick }: { name: string; onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      aria-label={t('admin.mail.openFor', { name })}
      title={t('admin.mail.title')}
      onClick={onClick}
      className="inline-flex size-9.5 items-center justify-center rounded-[10px] border border-line bg-transparent hover:bg-chip"
    >
      <Mail aria-hidden="true" className="size-4.5" />
    </button>
  );
}
