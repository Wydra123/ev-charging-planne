import { afterEach, describe, expect, it } from 'vitest';

import { mockSystemDark } from '@/test/system-dark';

import indexHtml from '../../../index.html?raw';
import { APPEARANCE_STORAGE_KEY } from './theme-sync';

/** The inline script in index.html's <head> that sets the look before the first paint. */
const bootScript = /<script>([\s\S]*?)<\/script>/.exec(indexHtml)?.[1] ?? '';
const root = document.documentElement;

function runBootScript(): void {
  const script = document.createElement('script');
  script.textContent = bootScript;
  document.head.append(script);
  script.remove();
}

describe('boot script in index.html', () => {
  afterEach(() => {
    root.removeAttribute('data-palette');
    root.classList.remove('dark');
    localStorage.clear();
  });

  it('reads the look ThemeSync keeps', () => {
    expect(bootScript).toContain(`'${APPEARANCE_STORAGE_KEY}'`);
  });

  it('starts in the theme and mode kept from the last visit', () => {
    mockSystemDark(false);
    localStorage.setItem(APPEARANCE_STORAGE_KEY, '{"theme":"sakura","colorMode":"dark"}');

    runBootScript();

    expect(root).toHaveAttribute('data-palette', 'sakura');
    expect(root).toHaveClass('dark');
  });

  it('starts light in a kept light mode, even on a dark system', () => {
    mockSystemDark(true);
    localStorage.setItem(APPEARANCE_STORAGE_KEY, '{"theme":"paris","colorMode":"light"}');

    runBootScript();

    expect(root).toHaveAttribute('data-palette', 'paris');
    expect(root).not.toHaveClass('dark');
  });

  it('starts a first visit in the classic theme, following the system', () => {
    mockSystemDark(true);
    runBootScript();
    expect(root).toHaveAttribute('data-palette', 'classic');
    expect(root).toHaveClass('dark');

    mockSystemDark(false);
    runBootScript();
    expect(root).not.toHaveClass('dark');
  });

  it.each([
    ['broken JSON', '{"theme":'],
    ['an unknown theme', '{"theme":"neon","colorMode":"light"}'],
    ['not an object', '42'],
  ])('falls back to the classic theme for %s', (_case, kept) => {
    mockSystemDark(false);
    localStorage.setItem(APPEARANCE_STORAGE_KEY, kept);

    runBootScript();

    expect(root).toHaveAttribute('data-palette', 'classic');
  });
});
