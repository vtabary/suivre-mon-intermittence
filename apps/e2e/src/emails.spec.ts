import type { Page } from '@playwright/test';
import { admin, leaveAssistant } from './account.ts';
import { receiveLink } from './mailbox.ts';
import { expect, test } from './test.ts';

async function fillNewPassword(page: Page, label: string, password: string) {
  await page.getByLabel(label, { exact: true }).fill(password);
  await page.getByLabel('Confirmer le mot de passe').fill(password);
}

test('invites by e-mail, then replaces a forgotten password', async ({
  page,
  browser,
}, testInfo) => {
  // Every test project uses the same server.
  const email = `charlie-${testInfo.project.name}@example.org`;
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guest = await context.newPage();
  const home = guest.getByRole('heading', { level: 1, name: 'Accueil' });

  await test.step('sends the invitation', async () => {
    await page.goto('/administration');
    await page.getByLabel('Adresse e-mail (facultatif)').fill(email);
    await page.getByRole('button', { name: 'Créer un lien' }).click();
    await expect(page.getByText(`Invitation envoyée à ${email}.`)).toBeVisible();
    await guest.goto(await receiveLink(page.request, email, 'invitation'));
    await expect(guest.getByLabel('Adresse e-mail')).toHaveValue(email);
    await fillNewPassword(guest, 'Mot de passe', 'the first password');
    await guest.getByRole('button', { name: 'Créer le compte' }).click();
    await leaveAssistant(guest);
    await expect(guest.getByText('Confirmez votre adresse e-mail')).toBeHidden();
  });

  await test.step('replaces the password', async () => {
    await context.clearCookies();
    await guest.goto('/');
    await guest.getByRole('link', { name: 'Mot de passe oublié ?' }).click();
    // The sign-in page also has a field with this label.
    await expect(guest.getByRole('heading', { name: 'Mot de passe oublié' })).toBeVisible();
    await guest.getByLabel('Adresse e-mail').fill(email);
    await guest.getByRole('button', { name: 'Recevoir un lien' }).click();
    await expect(guest.getByText('Si un compte utilise cette adresse')).toBeVisible();
    await guest.goto(await receiveLink(page.request, email, 'nouveau mot de passe'));
    await fillNewPassword(guest, 'Nouveau mot de passe', 'the second password');
    await guest.getByRole('button', { name: 'Enregistrer et se connecter' }).click();
    await expect(home).toBeVisible();
    await receiveLink(page.request, email, 'a été changé');
  });
  await context.close();
});

test('sends a test message', async ({ page }) => {
  await page.goto('/administration');
  await page.getByRole('button', { name: 'Envoyer un message d’essai' }).click();
  await expect(page.getByText(`Message envoyé à ${admin.email}`)).toBeVisible();
});

test('confirms the address of a new account', async ({ page, browser }, testInfo) => {
  const email = `alix-${testInfo.project.name}@example.org`;
  await page.goto('/administration');
  await page.getByRole('button', { name: 'Créer un lien' }).click();
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guest = await context.newPage();
  await guest.goto(await page.getByLabel('Lien d’invitation').inputValue());
  await guest.getByLabel('Adresse e-mail').fill(email);
  await fillNewPassword(guest, 'Mot de passe', 'a long password');
  await guest.getByRole('button', { name: 'Créer le compte' }).click();
  await leaveAssistant(guest);
  await expect(guest.getByText('Confirmez votre adresse e-mail')).toBeVisible();

  await guest.goto(await receiveLink(page.request, email, 'Confirmez'));
  await guest.getByRole('button', { name: 'Confirmer mon adresse' }).click();
  await expect(guest.getByText('est confirmée')).toBeVisible();
  await guest.getByRole('link', { name: 'Continuer' }).click();
  await expect(guest.getByRole('heading', { name: /pour connaître vos heures$/ })).toBeVisible();
  await expect(guest.getByText('Confirmez votre adresse e-mail')).toBeHidden();

  await test.step('replaces it', async () => {
    const newEmail = `new-${email}`;
    await guest.goto('/reglages');
    await guest.getByRole('link', { name: 'Modifier l’adresse e-mail' }).click();
    await guest.getByLabel('Nouvelle adresse e-mail').fill(newEmail);
    await guest.getByLabel('Votre mot de passe').fill('a long password');
    await guest.getByRole('button', { name: 'Recevoir un lien' }).click();
    await expect(guest.getByText('un lien vient d’y être envoyé')).toBeVisible();
    await guest.goto(await receiveLink(page.request, newEmail, 'nouvelle adresse'));
    await guest.getByRole('button', { name: 'Changer mon adresse' }).click();
    await expect(guest.getByText(`L’adresse ${newEmail} est confirmée`)).toBeVisible();
    await receiveLink(page.request, email, 'a été changée');
  });
  await context.close();
});
