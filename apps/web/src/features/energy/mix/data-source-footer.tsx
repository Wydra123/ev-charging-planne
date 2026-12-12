import { useTranslation } from 'react-i18next';

import { ukZoneName } from '../uk-zone';
import { useEnergyMix } from '../use-energy-mix';

/**
 * The design's footer of the mix page: where the data comes from and the time zone of its hours.
 * Reads the page's query, so the zone (GMT or BST) is the one of the data on screen.
 */
export function DataSourceFooter() {
  const { t } = useTranslation();
  const { data } = useEnergyMix();
  const zone = data && ukZoneName(data.generatedAt);

  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-[1200px] flex-wrap justify-between gap-2 px-8 py-5 text-[13px] text-muted-foreground">
        <span>{t('mix.footer.source')}</span>
        <span>{zone ? t('mix.footer.zone', { zone }) : t('mix.footer.zoneUnknown')}</span>
      </div>
    </footer>
  );
}
