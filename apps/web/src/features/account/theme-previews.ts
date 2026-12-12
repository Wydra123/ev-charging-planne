import type { Theme } from '@ev/shared';

/** The colours a theme preview is drawn with: the page, the text, the main action, the accent. */
export interface PreviewColors {
  bg: string;
  ink: string;
  cta: string;
  accent: string;
}

/**
 * Each theme's light and dark colours from `shared/ui/tokens.css` (theme-previews.spec.ts keeps
 * them equal). The previews of „Moje konto” show a mode or a theme other than the page's own, so
 * they cannot use the page's CSS variables, which only ever hold the current one.
 */
export const THEME_COLORS: Record<Theme, Record<'light' | 'dark', PreviewColors>> = {
  classic: {
    light: { bg: '#f5f4ef', ink: '#15171c', cta: '#d4f75a', accent: '#7a5af0' },
    dark: { bg: '#0e1013', ink: '#edeff2', cta: '#d4f75a', accent: '#9c83ff' },
  },
  sakura: {
    light: { bg: '#f7eff3', ink: '#16131f', cta: '#c1a0ac', accent: '#4a3f4b' },
    dark: { bg: '#16131f', ink: '#f0d9e4', cta: '#f0d9e4', accent: '#c1a0ac' },
  },
  paris: {
    light: { bg: '#eef2f5', ink: '#2a221c', cta: '#b1c7d4', accent: '#5e1c23' },
    dark: { bg: '#1b1714', ink: '#eef2f5', cta: '#b1c7d4', accent: '#849aad' },
  },
};

/** The stripes of each theme in „Kolory”, as the design draws them. */
export const THEME_SWATCHES: Record<Theme, readonly string[]> = {
  classic: ['#15171c', '#f5f4ef', '#d4f75a', '#7a5af0', '#2f9c85'],
  sakura: ['#16131f', '#f0d9e4', '#c1a0ac', '#4a3f4b', '#806c79'],
  paris: ['#b1c7d4', '#849aad', '#a1947f', '#605246', '#5e1c23'],
};
