import { defineConfig, type ViteUserConfig } from 'vitest/config';

// Resolve workspace packages to their sources, so tests never need a prior build.
const conditions = ['@smi/source', 'module', 'node', 'development|production'];

/** Measured in each project, then added up by `scripts/coverage.js`. */
export const coverage: NonNullable<ViteUserConfig['test']>['coverage'] = {
  provider: 'v8',
  // Also counts the files that no test imports: new code cannot go unnoticed.
  include: ['src/**/*.{ts,tsx}'],
  exclude: ['src/**/*.test.{ts,tsx}', 'src/**/test-*.{ts,tsx}', 'src/testing.ts', 'src/**/*.d.ts'],
  reporter: ['json-summary', 'html'],
};

export default defineConfig({
  ssr: { resolve: { conditions } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage,
  },
});
