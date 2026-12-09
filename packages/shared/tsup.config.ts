import { defineConfig } from 'tsup';

// Both formats are needed: Nest (apps/api) compiles to CommonJS, Vite (apps/web) consumes ESM.
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
});
