import { confirmEmail } from './account.ts';
import { expect, test } from './test.ts';

const dayFromNow = (count: number) =>
  new Date(Date.now() + count * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const toField = (day: string) => day.split('-').reverse().join('/');

test('guides a new account, which leaves then comes back', async ({ page, browser }, testInfo) => {
  // Every test project uses the same server.
  const email = `louison-${testInfo.project.name}@example.org`;
  await page.goto('/administration');
  await page.getByRole('button', { name: 'Créer un lien' }).click();
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guest = await context.newPage();
  const title = (name: string | RegExp) => guest.getByRole('heading', { level: 1, name });
  const goOn = () => guest.getByRole('button', { name: 'Continuer' }).click();

  await test.step('asks for the situation once the account is created', async () => {
    await guest.goto(await page.getByLabel('Lien d’invitation').inputValue());
    await guest.getByLabel('Adresse e-mail').fill(email);
    await guest.getByLabel('Mot de passe', { exact: true }).fill('a long password');
    await guest.getByLabel('Confirmer le mot de passe').fill('a long password');
    await guest.getByRole('button', { name: 'Créer le compte' }).click();
    await confirmEmail(guest, email);
    await guest.getByText('J’ai un droit d’intermittent en cours').click();
    await goOn();
  });

  await test.step('saves the rights', async () => {
    await expect(title('Votre droit en cours')).toBeVisible();
    await guest
      .getByRole('textbox', { name: 'Fin de contrat retenue' })
      .fill(toField(dayFromNow(-100)));
    await guest.getByText('Artiste, annexe 10').click();
    await goOn();
    await expect(title(/^Vos contrats depuis/)).toBeVisible();
  });

  await test.step('can be left, then resumed from the home page', async () => {
    await guest.getByRole('button', { name: /plus tard$/i }).click();
    await expect(guest.getByText('Il reste deux étapes pour connaître vos heures')).toBeVisible();
    await guest.reload();
    await guest.getByRole('link', { name: 'Reprendre la saisie' }).click();
    await expect(title(/^Vos contrats depuis/)).toBeVisible();
  });

  await test.step('adds a contract, and its employer', async () => {
    await guest.getByLabel('Employeur', { exact: true }).fill('Compagnie du Phare');
    await guest.getByRole('gridcell').getByText('15', { exact: true }).click();
    await guest.getByRole('button', { name: 'Ajouter ce contrat' }).click();
    await expect(guest.getByText('1 contrat ajouté')).toBeVisible();
    await goOn();
  });

  await test.step('shows the hours, then leaves room for the home page', async () => {
    await expect(title(/^Avez-vous eu une absence/)).toBeVisible();
    await guest.getByRole('button', { name: 'Voir mon résultat' }).click();
    await expect(title('Tout est prêt')).toBeVisible();
    await expect(guest.getByRole('heading', { name: /^Encore 495\sh à trouver$/ })).toBeVisible();
    await guest.getByText('Aller à mon accueil').click();
    await expect(title('Accueil')).toBeVisible();
    await expect(guest.getByText('Reprendre la saisie')).toBeHidden();
    await guest.reload();
    await expect(title('Accueil')).toBeVisible();
  });
  await context.close();
});
