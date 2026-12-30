import { randomInt } from 'node:crypto';
import { expect, test as base, type Locator, type Page } from '@playwright/test';

export { expect };

/**
 * Gives an address of its own to each test, as a reverse proxy does. The server limits the attempts
 * of each address, and the tests sign in faster than people.
 */
export const test = base.extend<{ policyViolations: undefined }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright requires this form.
  extraHTTPHeaders: async ({}, use) => {
    await use({ 'x-forwarded-for': `198.18.${String(randomInt(256))}.${String(randomInt(256))}` });
  },
  /** Fails a test whose pages try something that the Content-Security-Policy refuses. */
  policyViolations: [
    async ({ context }, use) => {
      const violations: string[] = [];
      context.on('console', (message) => {
        if (message.text().includes('Content Security Policy')) violations.push(message.text());
      });
      await use(undefined);
      expect(violations).toEqual([]);
    },
    { auto: true },
  ],
});

/** Chooses an action in the menu next to an item. */
export async function act(page: Page, menu: string, name: string) {
  await page.getByRole('button', { name: menu }).click();
  await page.getByRole('menuitem', { name }).click();
}

/** Same for the list of contracts, whose actions have buttons of their own on a large screen. */
export async function actOnContracts(page: Page, name: string) {
  const isWide = (page.viewportSize()?.width ?? 0) >= 768;
  if (isWide) await page.getByRole('link', { name }).or(page.getByRole('button', { name })).click();
  else await act(page, 'Actions sur la liste', name);
}

/** Chooses an option in a list, which opens outside the part of the page that holds its field. */
export async function choose(scope: Page | Locator, label: string, option: string) {
  await scope.getByRole('combobox', { name: label, exact: true }).click();
  const page = 'page' in scope ? scope.page() : scope;
  await page.getByRole('option', { name: option, exact: true }).click();
}

/** Chooses one of the options that are all visible. */
export async function pick(page: Page, label: string, option: string) {
  const group = page.getByRole('radiogroup', { name: label, exact: true });
  const chosen = group.getByRole('radio', { name: option, exact: true });
  await group.waitFor();
  // Only the most used employers are visible at first.
  const more = page.getByRole('button', { name: /^Afficher (les|le) / });
  while ((await chosen.count()) === 0) await more.click();
  await group.getByText(option, { exact: true }).click();
  await expect(chosen).toBeChecked();
}
