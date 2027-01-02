import { confirmEmail, leaveAssistant, openAccountMenu } from './account.ts';
import { expect, test } from './test.ts';

test('invites someone, with a link that works only once, who then deletes their account', async ({
  page,
  browser,
}, testInfo) => {
  await page.goto('/administration');
  await page.getByLabel('Pour qui ?').fill('Camille');
  await page.getByRole('button', { name: 'Créer un lien' }).click();
  const link = await page.getByLabel('Lien d’invitation').inputValue();
  await expect(page.getByLabel('Invitations en attente').getByText('Camille')).toBeVisible();

  // Every test project uses the same server.
  const email = `camille-${testInfo.project.name}@example.org`;
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guest = await context.newPage();
  await guest.goto(link);
  await guest.getByLabel('Adresse e-mail').fill(email);
  await guest.getByLabel('Mot de passe', { exact: true }).fill('another long password');
  await guest.getByLabel('Confirmer le mot de passe').fill('another long password');
  await guest.getByRole('button', { name: 'Créer le compte' }).click();
  await confirmEmail(guest, email);
  await leaveAssistant(guest);
  const menu = await openAccountMenu(guest);
  await expect(menu.getByText('Réglages')).toBeVisible();
  await expect(menu.getByText('Administration')).toBeHidden();
  expect((await guest.request.get('/api/admin/invitations')).status()).toBe(403);

  await context.clearCookies();
  await guest.goto('/');
  await guest.goto(link);
  await expect(guest.getByText('n’est plus valable')).toBeVisible();

  await guest.goto('/reglages');
  await guest.getByLabel('Adresse e-mail').fill(email);
  await guest.getByLabel('Mot de passe', { exact: true }).fill('another long password');
  await guest.getByRole('button', { name: 'Se connecter' }).click();
  await guest.getByRole('button', { name: 'Supprimer mon compte' }).click();
  await guest.getByLabel('Votre mot de passe').fill('another long password');
  await guest.getByRole('button', { name: 'Supprimer définitivement' }).click();
  await expect(guest.getByRole('heading', { name: 'Connexion', exact: true })).toBeVisible();
  await expect(guest.getByText('ont été supprimés')).toBeVisible();
  await context.close();

  await page.reload();
  await expect(page.getByText(email)).toBeHidden();
  await expect(page.getByText('Aucune invitation en attente.')).toBeVisible();
});
