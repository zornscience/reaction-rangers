import { defineConfig } from 'vitest/config';

// base './' keeps every asset URL relative, so the built folder works from any
// nested path with no server rewrites.
export default defineConfig({
  base: './',
  build: { target: 'es2020', outDir: 'dist', emptyOutDir: true },
  test: { environment: 'node', include: ['tests/*.test.ts'] },
});
