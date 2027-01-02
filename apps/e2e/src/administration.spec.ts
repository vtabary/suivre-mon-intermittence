import type { Page } from '@playwright/test';
import { confirmEmail, leaveAssistant } from './account.ts';
import { act, expect, test } from './test.ts';

test('opens registration, disables an account, then resets its password', async ({
  page,
  browser,
}, testInfo) => {
  // Every test project uses the same server.
  const email = `dominique-${testInfo.project.name}@example.org`;
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guest = await context.newPage();

  async function fillNewPassword(form: Page, label: string, password: string) {
    await form.getByLabel(label, { exact: true }).fill(password);
    await form.getByLabel('Confirmer le mot de passe').fill(password);
  }
  const home = guest.getByRole('heading', { level: 1, name: 'Accueil' });

  await page.goto('/administration');
  const registration = page.getByRole('switch', { name: 'Inscriptions libres' });
  await registration.click();
  await expect(registration).toBeChecked();

  await guest.goto('/');
  await guest.getByRole('link', { name: 'Créer un compte' }).click();
  // The sign-in page also has a field with this label.
  await expect(guest.getByRole('heading', { name: 'Créer un compte' })).toBeVisible();
  await guest.getByLabel('Adresse e-mail').fill(email);
  await fillNewPassword(guest, 'Mot de passe', 'the first password');
  await guest.getByRole('button', { name: 'Créer le compte' }).click();
  await confirmEmail(guest, email);
  await leaveAssistant(guest);
  for (const path of ['settings', 'accounts', 'invitations']) {
    expect((await guest.request.get(`/api/admin/${path}`)).status()).toBe(403);
  }

  await registration.click();
  await expect(registration).not.toBeChecked();
  const refused = await page.request.post('/api/auth/sign-up/email', {
    data: { name: '', email: 'nobody@example.org', password: 'a long password' },
  });
  expect(refused.status()).toBe(403);

  await page.reload();
  await page.getByRole('button', { name: `Désactiver ${email}` }).click();
  await expect(page.getByRole('button', { name: `Réactiver ${email}` })).toBeVisible();
  await guest.reload();
  await guest.getByLabel('Adresse e-mail').fill(email);
  await guest.getByLabel('Mot de passe').fill('the first password');
  await guest.getByRole('button', { name: 'Se connecter' }).click();
  await expect(guest.getByRole('alert')).toContainText('désactivé');

  await page.getByRole('button', { name: `Réactiver ${email}` }).click();
  await act(page, `Autres actions pour ${email}`, 'Réinitialiser le mot de passe');
  await guest.goto(await page.getByLabel('Lien de réinitialisation').inputValue());
  await expect(guest.getByText(email)).toBeVisible();
  await fillNewPassword(guest, 'Nouveau mot de passe', 'the second password');
  await guest.getByRole('button', { name: 'Enregistrer et se connecter' }).click();
  await expect(home).toBeVisible();
  await context.close();
});

test('asks visitors for a captcha, only while it is on', async ({ page, browser }) => {
  await page.goto('/administration');
  const captcha = page.getByRole('switch', { name: 'Captcha' });
  await captcha.click();
  await expect(captcha).toBeChecked();
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  try {
    const visitor = await context.newPage();
    await visitor.goto('/');
    await expect(visitor.getByText('Formulaire protégé contre les robots')).toBeVisible();
    await visitor.getByLabel('Adresse e-mail').fill('nobody@example.org');
    await visitor.getByLabel('Mot de passe').fill('a wrong password');
    await visitor.getByRole('button', { name: 'Se connecter' }).click();
    // The proof was accepted, unlike the password. Its computation is slow on a busy machine.
    await expect(visitor.getByRole('alert')).toContainText('incorrect', { timeout: 20_000 });
  } finally {
    // The other tests use the same server.
    await captcha.click();
    await expect(captcha).not.toBeChecked();
    await context.close();
  }
});

test('publishes the legal notice, which visitors read without an account', async ({
  page,
  browser,
}, testInfo) => {
  // Every test project uses the same server.
  const publisher = `Association ${testInfo.project.name}`;
  await page.goto('/administration');
  await page.getByRole('link', { name: 'Modifier les mentions légales' }).click();
  const form = page.getByRole('form', { name: 'Modifier les mentions légales' });
  await form.getByLabel('Nom de l’éditeur').fill(publisher);
  await form.getByLabel('Adresse de l’éditeur').fill('1 rue du Théâtre\n75001 Paris');
  await form.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(form).toBeHidden();

  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const visitor = await context.newPage();
  await visitor.goto('/');
  await visitor.getByRole('link', { name: 'Mentions légales et confidentialité' }).click();
  await expect(visitor.getByText(publisher)).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByText('75001 Paris')).toBeVisible();
  await context.close();
});
