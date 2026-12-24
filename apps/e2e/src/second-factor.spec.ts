import { createHmac } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

const password = 'a long password';

/** Computes the code that an authenticator application displays (RFC 6238). */
function readCode(key: string, time: number): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const letter of key) bits += alphabet.indexOf(letter).toString(2).padStart(5, '0');
  const bytes = bits.match(/.{8}/g) ?? [];
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(time / 30_000)));
  const secret = Buffer.from(bytes.map((byte) => parseInt(byte, 2)));
  const digest = createHmac('sha1', secret).update(counter).digest();
  const number = digest.readUInt32BE((digest.at(-1) ?? 0) & 15) & 0x7fffffff;
  return String(number % 1_000_000).padStart(6, '0');
}

/** Creates an account from an invitation, in a browser of its own. */
async function createAccount(administrator: Page, guest: Page, email: string) {
  await administrator.goto('/administration');
  await administrator.getByRole('button', { name: 'Créer un lien' }).click();
  await guest.goto(await administrator.getByLabel('Lien d’invitation').inputValue());
  await guest.getByLabel('Adresse e-mail').fill(email);
  await guest.getByLabel('Mot de passe', { exact: true }).fill(password);
  await guest.getByLabel('Confirmer le mot de passe').fill(password);
  await guest.getByRole('button', { name: 'Créer le compte' }).click();
  await expect(guest.getByRole('heading', { level: 1, name: 'Accueil' })).toBeVisible();
}

async function signOut(page: Page) {
  await page.goto('/reglages');
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
}

async function signIn(page: Page, email: string) {
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe').fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
}

test('protects an account with an application, until the administrator resets it', async ({
  page,
  browser,
}, testInfo) => {
  // Every test project uses the same server.
  const email = `sacha-${testInfo.project.name}@example.org`;
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guest = await context.newPage();
  const settings = guest.getByRole('heading', { level: 1, name: 'Réglages' });
  await createAccount(page, guest, email);
  let key = '';
  let backupCode = '';
  let activatedAt = 0;

  await test.step('activates the application', async () => {
    await guest.goto('/reglages');
    await guest.getByRole('button', { name: 'Activer' }).click();
    await guest.getByLabel('Votre mot de passe').fill(password);
    await guest.getByRole('button', { name: 'Continuer' }).click();
    key = await guest.getByLabel('Clé').inputValue();
    activatedAt = Date.now();
    await guest.getByLabel('Code affiché par l’application').fill(readCode(key, activatedAt));
    await guest.getByRole('button', { name: 'Vérifier et activer' }).click();
    const codes = guest.getByRole('list', { name: 'Codes de secours' }).getByRole('listitem');
    await expect(codes).toHaveCount(10);
    backupCode = await codes.first().innerText();
    await guest.getByRole('button', { name: 'J’ai noté mes codes' }).click();
  });

  await test.step('does not open with the password alone', async () => {
    await signOut(guest);
    await signIn(guest, email);
    await expect(guest.getByRole('heading', { name: 'Double authentification' })).toBeVisible();
    expect((await guest.request.get('/api/auth/list-sessions')).status()).toBe(401);
    // Coming back from the application must not lose the step.
    await guest.reload();
    await guest.getByLabel('Code').fill(readCode(key, activatedAt));
    await guest.getByRole('button', { name: 'Continuer' }).click();
    await expect(guest.getByRole('alert')).toContainText('déjà utilisé');
    // The server accepts the next code a little early.
    await guest.getByLabel('Code').fill(readCode(key, activatedAt + 30_000));
    await guest.getByRole('button', { name: 'Continuer' }).click();
    await expect(settings).toBeVisible();
  });

  await test.step('opens with a backup code', async () => {
    await signOut(guest);
    await signIn(guest, email);
    await guest.getByRole('button', { name: 'Utiliser un code de secours' }).click();
    await guest.getByLabel('Code de secours').fill(backupCode);
    await guest.getByRole('button', { name: 'Continuer' }).click();
    await expect(guest.getByText('Codes de secours restants : 9')).toBeVisible();
  });

  await test.step('opens with the password after a reset', async () => {
    await page.reload();
    const name = `Réinitialiser la double authentification de ${email}`;
    await page.getByRole('button', { name }).click();
    await expect(page.getByRole('button', { name })).toBeHidden();
    await guest.reload();
    await signIn(guest, email);
    await expect(settings).toBeVisible();
  });
  await context.close();
});

test('signs in with a passkey', async ({ page, browser }, testInfo) => {
  const email = `robin-${testInfo.project.name}@example.org`;
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guest = await context.newPage();
  const devTools = await context.newCDPSession(guest);
  await devTools.send('WebAuthn.enable');
  await devTools.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  await createAccount(page, guest, email);

  await guest.goto('/reglages');
  await guest.getByRole('button', { name: 'Ajouter une passkey' }).click();
  await guest.getByLabel('Votre mot de passe').fill(password);
  await guest.getByRole('button', { name: 'Créer la passkey' }).click();
  const removal = guest.getByRole('button', { name: /Supprimer la passkey/ });
  await expect(removal).toBeVisible();

  await signOut(guest);
  const button = guest.getByRole('button', { name: 'Continuer avec une passkey' });
  await button.click();
  await expect(guest.getByText(email).first()).toBeVisible();

  await removal.click();
  await expect(removal).toBeHidden();
  await signOut(guest);
  await button.click();
  await expect(guest.getByRole('alert')).toContainText('aucun compte');
  await context.close();
});
