import { mergeConfig } from 'vitest/config';
import { coverage } from '../../vitest.shared.ts';
import viteConfig from './vite.config.ts';

export default mergeConfig(viteConfig, {
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test-setup.ts'],
    // Some tests go through several pages.
    testTimeout: 20_000,
    restoreMocks: true,
    unstubGlobals: true,
    coverage,
  },
});
