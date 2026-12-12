import { describe, expect, it } from 'vitest';

import { detectLanguage } from './detect-language';

describe('detectLanguage', () => {
  it("keeps the visitor's own choice over the browser's languages", () => {
    expect(detectLanguage('en', ['pl-PL'])).toBe('en');
    expect(detectLanguage('pl', ['en-GB'])).toBe('pl');
  });

  it('takes the language of the browser, whatever its region', () => {
    expect(detectLanguage(null, ['pl-PL'])).toBe('pl');
    expect(detectLanguage(null, ['pl'])).toBe('pl');
    expect(detectLanguage(null, ['en-US'])).toBe('en');
    expect(detectLanguage(null, ['EN-gb'])).toBe('en');
  });

  it('takes the first language of the browser that the app has', () => {
    expect(detectLanguage(null, ['de-DE', 'pl-PL', 'en-GB'])).toBe('pl');
    expect(detectLanguage(null, ['fr-FR', 'en-US', 'pl-PL'])).toBe('en');
  });

  it('opens in English for a browser with none of our languages', () => {
    expect(detectLanguage(null, ['de-DE', 'fr-FR'])).toBe('en');
  });

  it('opens in Polish when the browser names no language at all', () => {
    expect(detectLanguage(null, [])).toBe('pl');
  });

  it('ignores a saved value that is not one of our languages', () => {
    expect(detectLanguage('de', ['pl-PL'])).toBe('pl');
    expect(detectLanguage('', [])).toBe('pl');
  });
});
