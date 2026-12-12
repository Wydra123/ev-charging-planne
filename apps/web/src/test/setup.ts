import '@testing-library/jest-dom/vitest';

import { cleanup, configure } from '@testing-library/react';
import i18n from 'i18next';
import { toast } from 'sonner';
import { afterAll, afterEach, beforeAll } from 'vitest';

import { initI18n, LANGUAGE_STORAGE_KEY } from '@/i18n/i18n';

import { server } from './msw-server';

// Tests read the Polish texts, whatever language the machine running them is in.
initI18n('pl');

// findBy… and waitFor give up after 1 s by default: too little for the first page of a file while
// other files render in parallel (it took up to 4 s on a busy machine). A broken page still fails,
// only a little later.
configure({ asyncUtilTimeout: 5000 });

// jsdom has no scrolling and prints "Not implemented" when ScrollRestoration (T5.1) calls this.
window.scrollTo = () => {};

// jsdom has no pointer capture; toasts (sonner) capture the pointer to be swiped away.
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
      // Throwing rejects the request, so it never reaches the real network.
      throw new Error('Request without an MSW handler');
    },
  }),
);

afterEach(async () => {
  server.resetHandlers();
  // Testing Library cleans up automatically only with Vitest globals, which we do not enable.
  cleanup();
  // sonner keeps its toasts in the module, so a toast of one test would show up in the next.
  toast.dismiss();
  // A test that switched the language leaves the next one in Polish again.
  await i18n.changeLanguage('pl');
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);

  // A rejected request alone may not fail the test (the UI may render its error state), so fail
  // explicitly: every request a test makes must have a handler.
  const requests = unhandledRequests.splice(0);
  if (requests.length > 0) {
    throw new Error(requests.join('\n'));
  }
});

afterAll(() => server.close());
