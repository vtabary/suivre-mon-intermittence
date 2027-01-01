import { expect, test } from '@playwright/test';
import { admin, adminState, leaveAssistant } from './account.ts';

test('creates the administrator on first launch', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Bienvenue' })).toBeVisible();
  await page.getByLabel('Adresse e-mail').fill(admin.email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(admin.password);
  await page.getByLabel('Confirmer le mot de passe').fill(admin.password);
  await page.getByRole('button', { name: 'Créer le compte' }).click();
  await leaveAssistant(page);
  await page.context().storageState({ path: adminState });
});
