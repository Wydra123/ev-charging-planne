import { COLOR_MODES, type ColorMode, type Me, type Theme, THEMES } from '@ev/shared';
import { type ReactNode, useId } from 'react';
import { useTranslation } from 'react-i18next';

import { FormAlert } from '@/shared/ui/form-alert';

import { THEME_COLORS, THEME_SWATCHES } from './theme-previews';
import { useUpdateAppearance } from './use-update-me';

const HINT = 'text-[13px] text-muted-foreground';

/**
 * The design's „Personalizacja”: the mode and the theme of the account (D-147), each saved as soon
 * as it is picked. Below 560 px the cards keep only their pictures; the names stay for readers.
 */
export function AppearanceCard({ me }: { me: Me }) {
  const { t } = useTranslation();
  const update = useUpdateAppearance();
  const id = useId();

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-4.5 rounded-[20px] border border-line bg-surface p-7 max-[420px]:p-5"
    >
      <div>
        <h2 id={`${id}-title`} className="text-[22px] font-semibold">
          {t('account.appearance.title')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('account.appearance.description')}</p>
      </div>
      {update.isError && <FormAlert>{t('account.appearance.error')}</FormAlert>}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-semibold">{t('account.appearance.mode')}</legend>
        <div className="grid grid-cols-3 gap-2.5">
          {COLOR_MODES.map((mode) => (
            <OptionCard
              key={mode}
              name={`${id}-mode`}
              checked={me.colorMode === mode}
              onPick={() => update.mutate({ colorMode: mode })}
              picture={<ModePreview mode={mode} theme={me.theme} />}
              label={t(`account.appearance.modes.${mode}`)}
            />
          ))}
        </div>
        <p className={HINT}>{t('account.appearance.modeHint')}</p>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-semibold">{t('account.appearance.theme')}</legend>
        <div className="grid grid-cols-3 gap-2.5">
          {THEMES.map((theme) => (
            <OptionCard
              key={theme}
              name={`${id}-theme`}
              checked={me.theme === theme}
              onPick={() => update.mutate({ theme })}
              picture={<ThemeSwatches theme={theme} />}
              label={t(`account.appearance.themes.${theme}.name`)}
              description={t(`account.appearance.themes.${theme}.description`)}
            />
          ))}
        </div>
        <p className={HINT}>{t('account.appearance.themeHint')}</p>
      </fieldset>
    </section>
  );
}

/** A picture with a radio button under it; the whole card picks the option. */
function OptionCard({
  name,
  checked,
  onPick,
  picture,
  label,
  description,
}: {
  name: string;
  checked: boolean;
  onPick: () => void;
  picture: ReactNode;
  label: string;
  description?: string;
}) {
  return (
    <label className="flex cursor-pointer flex-col gap-2.5 rounded-[14px] border border-line p-2 has-checked:border-brand has-checked:ring-1 has-checked:ring-brand">
      {picture}
      <span className="flex items-center gap-2 px-1 text-sm font-semibold max-[560px]:justify-center">
        <input
          type="radio"
          name={name}
          checked={checked}
          onChange={onPick}
          className="size-4.5 shrink-0 accent-brand"
        />
        <span className="max-[560px]:sr-only">{label}</span>
      </span>
      {description && (
        <span className="px-1 pb-1 text-[13px] leading-snug text-muted-foreground max-[560px]:hidden">
          {description}
        </span>
      )}
    </label>
  );
}

/**
 * A small page in the mode, drawn in the account's theme: „Systemowy” is half light, half dark.
 * Its colours are data (another mode than the page's own), so they come as inline styles.
 */
function ModePreview({ mode, theme }: { mode: ColorMode; theme: Theme }) {
  const { light, dark } = THEME_COLORS[theme];
  const page = mode === 'dark' ? dark : light;
  const background =
    mode === 'system' ? `linear-gradient(135deg, ${light.bg} 0 50%, ${dark.bg} 50% 100%)` : page.bg;
  const bars = mode === 'system' ? light.accent : page.ink;

  return (
    <span
      aria-hidden
      className="relative block h-18 rounded-[10px] border border-line"
      style={{ background }}
    >
      <span
        className="absolute top-3 left-3 h-1.5 w-1/2 rounded-full"
        style={{ background: bars }}
      />
      <span
        className="absolute top-6 left-3 h-1.5 w-1/3 rounded-full opacity-60"
        style={{ background: bars }}
      />
      <span
        className="absolute right-3 bottom-3 size-4 rounded-full"
        style={{ background: page.cta }}
      />
    </span>
  );
}

function ThemeSwatches({ theme }: { theme: Theme }) {
  return (
    <span aria-hidden className="flex h-18 overflow-hidden rounded-[10px]">
      {THEME_SWATCHES[theme].map((color) => (
        <span key={color} className="flex-1" style={{ background: color }} />
      ))}
    </span>
  );
}
