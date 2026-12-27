import { admin, openAccountMenu } from './account.ts';
import { replaceContainer } from './stack.ts';
import { expect, test } from './test.ts';

test('keeps the accounts and the sessions when the container is replaced', async ({ page }) => {
  test.setTimeout(120_000);
  replaceContainer();
  await page.goto('/reglages');
  const menu = await openAccountMenu(page);
  await expect(menu.getByText(admin.email)).toBeVisible();
  await expect(menu.getByText('Administrateur')).toBeVisible();
});
