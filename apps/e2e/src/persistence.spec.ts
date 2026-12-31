import { admin, openAccountMenu } from './account.ts';
import { replaceContainer } from './stack.ts';
import { expect, test } from './test.ts';

test('keeps the accounts and the sessions when the container is replaced', async ({ page }) => {
  test.setTimeout(120_000);
  replaceContainer();
  // Chromium drops its requests (ERR_NETWORK_CHANGED) while Docker sets up the new network, which can
  // leave the page blank: load it again until it shows.
  await expect(async () => {
    await page.goto('/reglages');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }).toPass({ timeout: 60_000 });
  const menu = await openAccountMenu(page);
  await expect(menu.getByText(admin.email)).toBeVisible();
  await expect(menu.getByText('Administrateur')).toBeVisible();
});
