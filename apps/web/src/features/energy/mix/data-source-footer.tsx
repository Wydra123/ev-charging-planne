import { useTranslation } from 'react-i18next';

import { ukZoneName } from '../uk-zone';
import { useEnergyMix } from '../use-energy-mix';

export function DataSourceFooter() {
  const { t } = useTranslation();
  const { data } = useEnergyMix();
  const zone = data && ukZoneName(data.generatedAt);

  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-page flex-wrap justify-between gap-2 px-8 py-5 text-[13px] text-muted-foreground">
        <span>{t('mix.footer.source')}</span>
        <span>{zone ? t('mix.footer.zone', { zone }) : t('mix.footer.zoneUnknown')}</span>
      </div>
    </footer>
  );
}
