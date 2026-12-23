import { defineConfig, devices } from '@playwright/test';
import { baseURL } from './src/stack.ts';

const isCI = Boolean(process.env['CI']);

export default defineConfig({
  testDir: 'src',
  globalSetup: './src/global-setup.ts',
  // All tests share one server, and one of them replaces it.
  workers: 1,
  forbidOnly: isCI,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, locale: 'fr-FR', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: devices['Desktop Chrome'] },
    { name: 'mobile', use: devices['Pixel 7'], testIgnore: 'persistence.spec.ts' },
  ],
});
