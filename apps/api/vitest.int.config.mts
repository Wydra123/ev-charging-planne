import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// Integration tests (`pnpm test:int`): real Postgres in Docker via Testcontainers (D-106).
export default defineConfig({
  plugins: [swc.vite()],
  test: {
    environment: 'node',
    include: ['test/**/*.int.spec.ts'],
    globalSetup: ['test/db/global-setup.ts'],
    // All files share one database and reset it before each test, so they must not run in parallel.
    fileParallelism: false,
    // The first run may pull the Postgres image.
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
