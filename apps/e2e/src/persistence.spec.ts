import { admin } from './account.ts';
import { replaceContainer } from './stack.ts';
import { expect, test } from './test.ts';

test('keeps the accounts and the sessions when the container is replaced', async ({ page }) => {
  test.setTimeout(120_000);
  replaceContainer();
  await page.goto('/reglages');
  await expect(page.getByText(`${admin.email} (administrateur)`)).toBeVisible();
});
