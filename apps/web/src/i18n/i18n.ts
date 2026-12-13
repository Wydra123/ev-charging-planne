import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { type Language } from './detect-language';
import en from './en.json';
import pl from './pl.json';

export const LANGUAGE_STORAGE_KEY = 'ev.language';

export function initI18n(language: Language): void {
  i18n.on('languageChanged', (lng) => {
    document.documentElement.lang = lng;
  });
  void i18n.use(initReactI18next).init({
    resources: { pl: { translation: pl }, en: { translation: en } },
    lng: language,
    fallbackLng: 'pl',
    initAsync: false,
    interpolation: { escapeValue: false },
  });
}

export function chooseLanguage(language: Language): void {
  void i18n.changeLanguage(language);
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {}
}

export function savedLanguage(): string | null {
  try {
    return localStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    return null;
  }
}
