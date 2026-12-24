import { randomInt } from 'node:crypto';
import { test as base } from '@playwright/test';

export { expect } from '@playwright/test';

/**
 * Gives an address of its own to each test, as a reverse proxy does. The server limits the attempts
 * of each address, and the tests sign in faster than people.
 */
export const test = base.extend({
  // eslint-disable-next-line no-empty-pattern -- Playwright requires this form.
  extraHTTPHeaders: async ({}, use) => {
    await use({ 'x-forwarded-for': `198.18.${String(randomInt(256))}.${String(randomInt(256))}` });
  },
});
