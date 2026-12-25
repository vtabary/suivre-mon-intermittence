import { admin } from './account.ts';
import { expect, test } from './test.ts';

test.use({ storageState: { cookies: [], origins: [] } });

test('signs in, stays signed in after a reload, then signs out', async ({ page }) => {
  await page.goto('/reglages');
  await page.getByLabel('Adresse e-mail').fill(admin.email);
  await page.getByLabel('Mot de passe').fill('wrong password');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('alert')).toContainText('incorrect');

  await page.getByLabel('Mot de passe').fill(admin.password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Cet appareil')).toBeVisible();

  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.getByRole('heading', { name: 'Connexion', exact: true })).toBeVisible();
  expect((await page.request.get('/api/auth/list-sessions')).status()).toBe(401);
});
