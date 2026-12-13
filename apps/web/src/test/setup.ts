import '@testing-library/jest-dom/vitest';

import { cleanup, configure } from '@testing-library/react';
import i18n from 'i18next';
import { toast } from 'sonner';
import { afterAll, afterEach, beforeAll } from 'vitest';

import { initI18n, LANGUAGE_STORAGE_KEY } from '@/i18n/i18n';

import { server } from './msw-server';

initI18n('pl');

configure({ asyncUtilTimeout: 5000 });

window.scrollTo = () => {};

if (!('setPointerCapture' in Element.prototype)) {
  Object.assign(Element.prototype, {
    setPointerCapture: () => {},
    releasePointerCapture: () => {},
    hasPointerCapture: () => false,
  });
}

const unhandledRequests: string[] = [];

beforeAll(() =>
  server.listen({
    async onUnhandledFrame({ frame }) {
      unhandledRequests.push(await frame.getUnhandledMessage());
      throw new Error('Request without an MSW handler');
    },
  }),
);

afterEach(async () => {
  server.resetHandlers();
  cleanup();
  toast.dismiss();
  await i18n.changeLanguage('pl');
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);

  const requests = unhandledRequests.splice(0);
  if (requests.length > 0) {
    throw new Error(requests.join('\n'));
  }
});

afterAll(() => server.close());
