import 'i18next';

import type pl from './pl.json';

// Polish is the source language: t('nav.mix') type-checks against its keys, and a test keeps
// en.json in step with it.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof pl };
  }
}
