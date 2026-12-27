import { expect, type Page } from '@playwright/test';

export const admin = { email: 'admin@example.org', password: 'a long password' };

/** Browser state of the signed-in administrator, saved by `installation.setup.ts`. */
export const adminState = 'test-results/.auth/admin.json';

/** Opens the menu of the top bar, which shows who is signed in. */
export async function openAccountMenu(page: Page) {
  await page.getByRole('button', { name: 'Menu du compte' }).click();
  return page.getByRole('menu');
}

export async function signOut(page: Page) {
  const menu = await openAccountMenu(page);
  await menu.getByRole('menuitem', { name: 'Se déconnecter' }).click();
  await expect(page.getByRole('heading', { name: 'Connexion', exact: true })).toBeVisible();
}
