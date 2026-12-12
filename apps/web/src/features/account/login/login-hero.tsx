import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Logo } from '@/shared/ui/logo';

import { ChargingScene } from './charging-scene';
import { LiveFigures } from './live-figures';

/**
 * The dark half of the sign-in screen: what the app is for, with two live figures from the
 * forecast under the text.
 */
export function LoginHero() {
  const { t } = useTranslation();

  return (
    <section
      aria-label={t('login.about')}
      className="flex min-w-0 flex-[1_1_560px] flex-col justify-between gap-8 bg-hero px-12 pt-10 pb-12 text-hero-ink max-[560px]:px-6"
    >
      <Link to="/" className="flex items-center gap-2.5 self-start rounded-md">
        <Logo className="block" />
        <span className="font-display text-lg font-bold">{t('app.name')}</span>
      </Link>

      <ChargingScene className="h-auto max-h-[420px] w-full" />

      <div className="flex flex-col gap-3.5">
        <h1 className="font-display text-[44px] leading-[1.08] font-semibold tracking-[-0.02em] text-balance">
          {t('login.tagline')}
        </h1>
        <p className="max-w-[520px] text-hero-ink/80">{t('login.intro')}</p>
        <LiveFigures />
      </div>
    </section>
  );
}
