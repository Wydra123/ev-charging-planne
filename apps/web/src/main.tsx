// Fonts are bundled with the app (no request to Google Fonts). Bricolage with the optical-size
// axis, as in the design: headings at different sizes get matching letter shapes.
import '@fontsource-variable/bricolage-grotesque/opsz.css';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app/app';
import { Providers } from './app/providers';
import { detectLanguage } from './i18n/detect-language';
import { initI18n, savedLanguage } from './i18n/i18n';

initI18n(detectLanguage(savedLanguage(), navigator.languages));

const root = document.getElementById('root');
if (!root) {
  throw new Error('Missing #root element in index.html');
}

createRoot(root).render(
  <StrictMode>
    <Providers>
      <App />
    </Providers>
  </StrictMode>,
);
