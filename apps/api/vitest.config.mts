import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [swc.vite()],
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    // Controller tests start a Nest app; the first one in a file also loads Nest and Express. With
    // files running in parallel next to the web tests (`pnpm test`), that took 7–9 s on a busy
    // machine, past the default 5 s, though ~1 s alone.
    testTimeout: 15_000,
  },
});
