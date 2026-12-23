import { defineConfig, devices } from '@playwright/test';
import { adminState } from './src/account.ts';
import { baseURL, hostRules } from './src/stack.ts';

const isCI = Boolean(process.env['CI']);

export default defineConfig({
  testDir: 'src',
  globalSetup: './src/global-setup.ts',
  // All tests share one server, and one of them replaces it.
  workers: 1,
  forbidOnly: isCI,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    locale: 'fr-FR',
    trace: 'retain-on-failure',
    launchOptions: { args: [`--host-resolver-rules=${hostRules}`] },
  },
  projects: [
    { name: 'installation', testMatch: 'installation.setup.ts' },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], storageState: adminState },
      dependencies: ['installation'],
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], storageState: adminState },
      dependencies: ['installation'],
      testIgnore: 'persistence.spec.ts',
    },
  ],
});
