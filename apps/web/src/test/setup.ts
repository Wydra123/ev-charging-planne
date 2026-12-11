import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';

import { server } from './msw-server';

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

afterEach(() => {
  server.resetHandlers();
  // Testing Library cleans up automatically only with Vitest globals, which we do not enable.
  cleanup();

  // A rejected request alone may not fail the test (the UI may render its error state), so fail
  // explicitly: every request a test makes must have a handler.
  const requests = unhandledRequests.splice(0);
  if (requests.length > 0) {
    throw new Error(requests.join('\n'));
  }
});

afterAll(() => server.close());
