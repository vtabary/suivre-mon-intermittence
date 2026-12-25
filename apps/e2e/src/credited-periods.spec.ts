import { choose, expect, test } from './test.ts';

test('adds a training, changes it, then deletes it', async ({ page }, testInfo) => {
  // Every test project uses the same account: each has a year of its own.
  const year = testInfo.project.name.includes('mobile') ? '2031' : '2030';
  await page.goto('/contrats');
  await page.getByRole('link', { name: 'Absences et formations' }).click();
  await choose(page, 'Nature', 'Formation');
  await page.getByRole('textbox', { name: 'Premier jour' }).fill(`${year}-09-01`);
  await page.getByRole('textbox', { name: 'Dernier jour' }).fill(`${year}-09-05`);
  await page.getByLabel('Heures').fill('32,5');
  // The page fits the width of the screen.
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  );
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();

  const items = page.getByLabel('Vos périodes').getByRole('listitem');
  const item = items.filter({ hasText: `sept. ${year}` });
  await expect(item).toContainText('32,5 h');
  await item.getByRole('button', { name: 'Modifier' }).click();
  const form = page.getByRole('form', { name: 'Modifier la période' });
  await choose(form, 'Nature', 'Maternité');
  await form.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(item).toContainText('Maternité');
  await page.reload();
  await expect(item).not.toContainText('32,5 h');

  await item.getByRole('button', { name: 'Supprimer' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Supprimer' }).click();
  await expect(item).toHaveCount(0);
});
