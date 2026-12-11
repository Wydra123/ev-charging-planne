import { defineConfig } from 'tsup';

// Both formats are needed: Nest (apps/api) compiles to CommonJS, Vite (apps/web) consumes ESM.
export default defineConfig((options) => ({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  // In watch mode (`pnpm dev`) the API reads dist/ while tsup rebuilds, so never wipe it there.
  clean: !options.watch,
}));
