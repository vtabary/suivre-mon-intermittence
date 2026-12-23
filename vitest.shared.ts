import { defineConfig } from 'vitest/config';

// Resolve workspace packages to their sources, so tests never need a prior build.
const conditions = ['@smi/source', 'module', 'node', 'development|production'];

export default defineConfig({
  ssr: { resolve: { conditions } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
