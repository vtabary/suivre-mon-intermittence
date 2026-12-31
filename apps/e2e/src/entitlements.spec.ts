import { openFromMenu } from './account.ts';
import { choose, expect, test } from './test.ts';

test('asks for the days left in the general scheme', async ({ page }) => {
  // Nothing is saved: the other tests need an account without rights of the general scheme.
  await page.goto('/contrats/droits/nouveau');
  await choose(page, 'Type de droit', 'Chômage (régime général)');
  await expect(page.getByLabel('Jours d’indemnisation restants')).toBeVisible();
  await page.getByLabel('Jours d’indemnisation restants').fill('204');
  await page.getByRole('textbox', { name: 'À la date du' }).fill('2026-12-31');
  await expect(page.getByText(/^Fin de droits au plus tôt : 24 juil/)).toBeVisible();
  await expect(page.getByLabel('Franchise congés payés')).toBeHidden();
});

test('adds rights, changes them, then deletes them', async ({ page }, testInfo) => {
  // Every test project uses the same account: each has a year of its own.
  const year = testInfo.project.name.includes('mobile') ? 2021 : 2020;
  await page.goto('/contrats');
  await openFromMenu(page, 'Droits et absences');
  await page.getByRole('link', { name: 'Ajouter un droit' }).click();
  await choose(page, 'Type de droit', 'Annexe 10 (artistes)');
  await page.getByRole('textbox', { name: 'Fin de contrat retenue' }).fill(`${String(year)}-03-15`);
  await expect(page.getByText(`Date anniversaire : 15 mars ${String(year + 1)}`)).toBeVisible();
  await page.getByLabel('Allocation journalière brute').fill('52,43');
  await page.getByLabel('Franchise congés payés').fill('18');
  await page.getByLabel('Franchise salaires').fill('0');
  // The page fits the width of the screen.
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  );
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();

  const items = page.getByLabel('Droits précédents').getByRole('listitem');
  const item = items.filter({ hasText: `15 mars ${String(year)} – 15 mars` });
  await expect(item).toContainText(/52,43\s€ brut par jour/);
  await item.getByRole('link', { name: 'Modifier' }).click();
  const form = page.getByRole('form', { name: 'Modifier le droit' });
  await choose(form, 'Type de droit', 'Annexe 8 (techniciens)');
  await form.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(item).toContainText('Annexe 8');
  await expect(form).toBeHidden();
  await page.reload();
  await expect(item).toContainText('Annexe 8');

  await item.getByRole('link', { name: 'Modifier' }).click();
  await expect(form.getByLabel('Franchise congés payés')).toHaveValue('18');
  await expect(form.getByLabel('Franchise salaires')).toHaveValue('0');
  await page.getByRole('button', { name: 'Supprimer le droit' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Supprimer' }).click();
  await expect(item).toHaveCount(0);
});
