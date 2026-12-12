/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          // React and the router in a file of their own (D-166): they change only with an upgrade,
          // so browsers keep them cached across deployments of the app.
          groups: [
            {
              name: 'react',
              test: /[\\/]node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
            },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.spec.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    // Files run in parallel and the first test of each pays for warming up React and jsdom; on a
    // busy machine (e.g. OneDrive syncing the repo) the default 5 s cut off tests that pass alone.
    testTimeout: 10_000,
    // Vitest empties CSS imports by default; the token tests read stylesheets as text (?raw).
    css: { include: [/\.css\?raw$/] },
    // Requests to this origin are answered by MSW handlers; nothing goes to the network.
    env: { VITE_API_URL: 'http://api.test' },
  },
});
