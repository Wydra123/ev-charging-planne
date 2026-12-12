import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { type Language } from './detect-language';
import en from './en.json';
import pl from './pl.json';

/** Where the visitor's own choice of language is kept (D-147: for everyone, in localStorage). */
export const LANGUAGE_STORAGE_KEY = 'ev.language';

/**
 * Starts the translations in the given language: the app passes the detected one, tests Polish.
 * The texts are bundled, so they are ready at once: no loading state, no Suspense.
 */
export function initI18n(language: Language): void {
  // <html lang> tells screen readers and the browser's spell check how to read the page.
  i18n.on('languageChanged', (lng) => {
    document.documentElement.lang = lng;
  });
  void i18n.use(initReactI18next).init({
    resources: { pl: { translation: pl }, en: { translation: en } },
    lng: language,
    fallbackLng: 'pl',
    initAsync: false,
    // React escapes what it renders already.
    interpolation: { escapeValue: false },
  });
}

/** Switches the language and remembers it for the next visit. */
export function chooseLanguage(language: Language): void {
  void i18n.changeLanguage(language);
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Storage switched off by the browser: the choice lasts until the page is closed.
  }
}

/** The language chosen on an earlier visit, if any. */
export function savedLanguage(): string | null {
  try {
    return localStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    return null;
  }
}
