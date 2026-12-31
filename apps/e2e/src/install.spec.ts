import { openAccountMenu } from './account.ts';
import { expect, test } from './test.ts';

test('is offered in the menu of a phone only', async ({ page, isMobile }) => {
  await page.goto('/');
  const menu = await openAccountMenu(page);
  await expect(menu.getByText('Réglages')).toBeVisible();
  const link = menu.getByText('Installer l’application');
  if (!isMobile) {
    await expect(link).toHaveCount(0);
    return;
  }
  await link.click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Installer l’application' }),
  ).toBeVisible();
});

test('can be installed', async ({ page }) => {
  await page.goto('/reglages');
  // Asks Chromium itself what it reads, and what prevents the installation.
  const devtools = await page.context().newCDPSession(page);
  const manifest = await devtools.send('Page.getAppManifest');
  expect(manifest.url).toContain('/manifest.webmanifest');
  expect(manifest.errors).toEqual([]);
  const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors');
  // The tests run in private windows, from which nothing can be installed.
  expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([]);
});

test('explains that the server cannot be reached, then opens the page asked for', async ({
  page,
  context,
}) => {
  await page.goto('/reglages');
  // As text: the types of the tests are those of Node.js.
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)');
  await context.setOffline(true);
  await page.goto('/contrats');
  await expect(page.getByRole('heading', { name: 'Serveur injoignable' })).toBeVisible();
  await context.setOffline(false);
  await page.getByRole('link', { name: 'Réessayer' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Contrats' })).toBeVisible();
  await expect(page).toHaveURL('/contrats');
});
