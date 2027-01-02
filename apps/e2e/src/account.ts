import { expect, type Page } from '@playwright/test';
import { receiveLink } from './mailbox.ts';

export const admin = { email: 'admin@example.org', password: 'a long password' };

/** Browser state of the signed-in administrator, saved by `installation.setup.ts`. */
export const adminState = 'test-results/.auth/admin.json';

/** From the `md` breakpoint, the navigation is in a side column. */
const isWide = (page: Page) => (page.viewportSize()?.width ?? 0) >= 768;

/** Opens the menu that shows who is signed in. On a phone, it is a page. */
export async function openAccountMenu(page: Page) {
  if (isWide(page)) {
    await page.getByRole('button', { name: 'Compte et apparence' }).click();
    return page.getByRole('menu');
  }
  if (new URL(page.url()).pathname !== '/menu') {
    await page.getByRole('link', { name: 'Menu et compte' }).click();
  }
  await expect(page.getByRole('heading', { level: 1, name: 'Menu' })).toBeVisible();
  return page.getByRole('main');
}

/** Opens the link received by a new account, which cannot use the application before that. */
export async function confirmEmail(page: Page, email: string) {
  await expect(page.getByRole('heading', { name: 'Confirmez votre adresse e-mail' })).toBeVisible();
  await page.goto(await receiveLink(page.request, email, 'Confirmez'));
  await page.getByRole('button', { name: 'Confirmer mon adresse' }).click();
  await expect(page.getByText('est confirmée')).toBeVisible();
  await page.getByRole('link', { name: 'Continuer' }).click();
}

/** Leaves the assistant that opens the first time someone signs in, and goes to the home page. */
export async function leaveAssistant(page: Page) {
  await expect(page.getByText('Où en sont vos droits ?')).toBeVisible();
  await page
    .getByRole('button', { name: isWide(page) ? 'Terminer plus tard' : 'Plus tard' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Accueil' })).toBeVisible();
}

/** Opens a page that the bar at the bottom of a phone has no room for. */
export async function openFromMenu(page: Page, name: string) {
  if (!isWide(page)) await openAccountMenu(page);
  await page.getByRole('link', { name }).click();
}

/** Signs out, and stays at the same address: the menu of a phone goes back to the home page. */
export async function signOut(page: Page) {
  const address = page.url();
  const menu = await openAccountMenu(page);
  await menu.getByText('Se déconnecter').click();
  await expect(page.getByRole('heading', { name: 'Connexion', exact: true })).toBeVisible();
  if (page.url() !== address) await page.goto(address);
}
