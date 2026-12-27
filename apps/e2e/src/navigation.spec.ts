import { expect, test } from './test.ts';

test('shows a working server', async ({ page }) => {
  await page.goto('/administration');
  await expect(page.getByText('En service')).toBeVisible();
});

test('opens the settings from the account menu, then reloads them', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu du compte' }).click();
  await page.getByRole('menuitem', { name: 'Réglages' }).click();
  await expect(page).toHaveURL('/reglages');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();
});

test('remembers the theme after a reload', async ({ page }) => {
  await page.goto('/reglages');
  await page.getByRole('radio', { name: 'Sombre' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.getByRole('radio', { name: 'Sombre' })).toBeChecked();
});
