import { expect, test, type Page } from '@playwright/test';

const button = { name: 'Continuer avec Dex' };

/** Fills in the form of the identity provider, on its own website. */
async function signInAtProvider(page: Page, email: string) {
  await expect(page).toHaveURL(/^http:\/\/oidc\.test:5556\//);
  await page.locator('#login').fill(email);
  await page.locator('#password').fill('password');
  await page.locator('#submit-login').click();
}

test('signs in with the identity provider', async ({ page, browser }, testInfo) => {
  // Every test project uses the same server.
  const email = `guest-${testInfo.project.name}@example.org`;
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guest = await context.newPage();
  const home = guest.getByRole('heading', { level: 1, name: 'Accueil' });

  await test.step('refuses a stranger', async () => {
    await guest.goto('/');
    await guest.getByRole('button', button).click();
    await signInAtProvider(guest, email);
    await expect(guest.getByText('Les inscriptions sont fermées')).toBeVisible();
  });

  await test.step('creates the account of a guest', async () => {
    await page.goto('/administration');
    await expect(page.getByText('Joignable', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Créer un lien' }).click();
    await guest.goto(await page.getByLabel('Lien d’invitation').inputValue());
    await guest.getByRole('button', button).click();
    await signInAtProvider(guest, email);
    await expect(home).toBeVisible();
    await guest.goto('/reglages');
    await expect(guest.getByText(email)).toBeVisible();
    await expect(guest.getByText('seul moyen de connexion')).toBeVisible();
    await guest.getByRole('button', { name: 'Se déconnecter' }).click();
  });

  await test.step('signs in again, with the password form hidden', async () => {
    const hidden = page.getByRole('switch', { name: 'Masquer la connexion par mot de passe' });
    await hidden.click();
    await expect(hidden).toBeChecked();
    await guest.goto('/');
    await expect(guest.getByRole('button', button)).toBeVisible();
    await expect(guest.getByLabel('Mot de passe')).toBeHidden();
    await guest.getByRole('button', { name: 'Utiliser un mot de passe' }).click();
    await expect(guest.getByLabel('Mot de passe')).toBeVisible();
    await guest.getByRole('button', button).click();
    await signInAtProvider(guest, email);
    await expect(home).toBeVisible();
    await hidden.click();
    await expect(hidden).not.toBeChecked();
  });
  await context.close();
});

test('links an existing account, then unlinks it', async ({ page }) => {
  await page.goto('/reglages');
  await page.getByRole('button', { name: 'Lier mon compte' }).click();
  await signInAtProvider(page, 'administrator@example.org');
  await expect(page).toHaveURL('/reglages');
  await page.getByRole('button', { name: 'Délier mon compte' }).click();
  await expect(page.getByRole('button', { name: 'Lier mon compte' })).toBeVisible();
});
