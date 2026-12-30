import { openFromMenu } from './account.ts';
import { choose, expect, test } from './test.ts';

test('adds a training, changes it, then deletes it', async ({ page }, testInfo) => {
  // Every test project uses the same account: each has a year of its own.
  const year = testInfo.project.name.includes('mobile') ? '2031' : '2030';
  await page.goto('/contrats');
  await openFromMenu(page, 'Droits et absences');
  await page.getByRole('link', { name: 'Ajouter une période' }).click();
  await choose(page, 'Nature', 'Formation');
  await page.getByRole('textbox', { name: 'Premier jour' }).fill(`${year}-09-01`);
  await page.getByRole('textbox', { name: 'Dernier jour' }).fill(`${year}-09-05`);
  await page.getByLabel('Heures').fill('32,5');
  // The page fits the width of the screen.
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  );
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();

  const items = page.getByLabel('Absences et formations').getByRole('listitem');
  const item = items.filter({ hasText: `sept. ${year}` });
  await expect(item).toContainText('32,5 h');
  await item.getByRole('link', { name: 'Modifier' }).click();
  const form = page.getByRole('form', { name: 'Modifier la période' });
  await choose(form, 'Nature', 'Maternité');
  await form.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(item).toContainText('Maternité');
  await expect(form).toBeHidden();
  await page.reload();
  await expect(item).not.toContainText('32,5 h');

  // On the calendar, even on the narrowest screens.
  const size = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`/calendrier?mois=${year}-09`);
  const days = page.getByRole('button', { name: /; Maternité$/ });
  await expect(days).toHaveCount(5);
  const marks = `[...document.querySelectorAll('td button > span')]`;
  expect(await page.evaluate(`${marks}.every((one) => one.scrollWidth <= one.clientWidth)`)).toBe(
    true,
  );
  if (size) await page.setViewportSize(size);
  await days.first().click();
  await page.getByRole('dialog').getByRole('link', { name: 'Modifier Maternité' }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page).toHaveURL(`/calendrier?mois=${year}-09`);

  // Former address of the list.
  await page.goto('/contrats/absences');
  await item.getByRole('link', { name: 'Modifier' }).click();
  await page.getByRole('button', { name: 'Supprimer la période' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Supprimer' }).click();
  await expect(item).toHaveCount(0);
});
