import { openFromMenu } from './account.ts';
import { expect, test } from './test.ts';

test('fills in the profile', async ({ page }) => {
  await page.goto('/reglages');
  await page.getByRole('textbox', { name: 'Date de naissance' }).fill('1985-04-12');
  await page.getByRole('radio', { name: 'Taux réduit' }).click();
  const alsaceMoselle = page.getByRole('switch', { name: 'Alsace-Moselle' });
  await alsaceMoselle.setChecked(true);
  await page.getByRole('button', { name: 'Enregistrer le profil' }).click();
  await expect(page.getByText('Profil enregistré.')).toBeVisible();

  // A change makes the message disappear.
  await page.getByRole('radio', { name: 'Taux plein' }).click();
  await expect(page.getByText('Profil enregistré.')).toBeHidden();

  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Date de naissance' })).toHaveValue('12/04/1985');
  await expect(page.getByRole('radio', { name: 'Taux réduit' })).toBeChecked();
  await expect(alsaceMoselle).toBeChecked();
});

test('adds an employer, then changes it', async ({ page }, testInfo) => {
  // Every test project uses the same account.
  const name = `Théâtre ${testInfo.project.name}`;
  await page.goto('/');
  await openFromMenu(page, 'Employeurs');
  await page.getByRole('link', { name: 'Ajouter un employeur' }).click();
  await page.getByLabel('Nom').fill(name);
  await page.getByRole('button', { name: 'Ajouter' }).click();

  await page.getByRole('link', { name: `Modifier ${name}` }).click();
  const form = page.getByRole('form', { name: `Modifier ${name}` });
  await expect(form.getByLabel('Nom')).toBeFocused();
  await form.getByLabel('Nom').fill(`${name} municipal`);
  await form.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(form).toBeHidden();
  await page.reload();
  await expect(page.getByLabel('Vos employeurs').getByText(`${name} municipal`)).toBeVisible();
});
