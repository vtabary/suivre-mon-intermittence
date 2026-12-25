import { expect, test } from './test.ts';

test('enters a date, changes it, then deletes it', async ({ page }, testInfo) => {
  // Every test project uses the same account.
  const employer = `Festival ${testInfo.project.name}`;
  await page.goto('/employeurs');
  await page.getByLabel('Nom').fill(employer);
  await page.getByRole('button', { name: 'Ajouter' }).click();
  await expect(page.getByText(`${employer} a été ajouté.`)).toBeVisible();

  await page.getByRole('link', { name: 'Contrats' }).click();
  await page.getByRole('link', { name: 'Ajouter un contrat' }).click();
  await page.getByLabel('Employeur').selectOption(employer);
  await page.getByLabel('Libellé').fill('L’École des femmes');
  await page.getByLabel('Annexe').selectOption('Annexe 10 (artistes)');
  await page.getByRole('textbox', { name: 'Début du contrat' }).fill('2026-06-01');
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue('01/06/2026');
  await page.getByLabel('Brut en euros').fill('150,50');
  // The form fits the width of the screen.
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  );
  await page.getByRole('button', { name: 'Enregistrer le contrat' }).click();

  const item = page.getByLabel('Vos contrats').getByRole('listitem').filter({ hasText: employer });
  await expect(item).toContainText('1 cachet · 150,50 € brut');

  // An employer that is used cannot be deleted.
  const dialog = page.getByRole('alertdialog');
  const removeEmployer = async () => {
    await page.getByRole('link', { name: 'Employeurs' }).click();
    await page.getByRole('button', { name: `Supprimer ${employer}` }).click();
    await dialog.getByRole('button', { name: 'Supprimer' }).click();
  };
  await removeEmployer();
  await expect(dialog.getByRole('alert')).toContainText('Au moins un contrat utilise');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: `Supprimer ${employer}` })).toBeFocused();
  await page.getByRole('link', { name: 'Contrats' }).click();

  await item.getByRole('link', { name: 'Modifier' }).click();
  await page.getByRole('textbox', { name: 'Fin du contrat' }).fill('');
  await page.getByRole('button', { name: 'Ouvrir le calendrier : Fin du contrat' }).click();
  const picker = page.getByRole('dialog', { name: 'Calendrier : Fin du contrat' });
  await picker.getByRole('combobox', { name: "Choisir l'année" }).selectOption('2026');
  await picker.getByRole('combobox', { name: 'Choisir le mois' }).selectOption('juin');
  await picker
    .getByRole('button', { name: /2 juin 2026/ })
    .first()
    .click();
  await expect(page.getByRole('textbox', { name: 'Fin du contrat' })).toHaveValue('02/06/2026');
  await page.getByRole('button', { name: 'Ajouter une date' }).click();
  const second = page.getByRole('group', { name: 'Date 2' });
  await expect(second.getByLabel('Date', { exact: true })).toBeFocused();
  await second.getByLabel('Date', { exact: true }).fill('2026-06-02');
  await second.getByLabel('Déclaration').selectOption('Nombre d’heures');
  await second.getByLabel('Heures').fill('7,5');
  await page.getByRole('button', { name: 'Enregistrer le contrat' }).click();
  await expect(page).toHaveURL('/contrats');
  await page.reload();
  await expect(item).toContainText('1 cachet · 7,5 h · brut à compléter');

  // Several dates at once, in the calendar.
  await item.getByRole('link', { name: 'Modifier' }).click();
  await page.getByRole('textbox', { name: 'Fin du contrat' }).fill('2026-06-30');
  await page.getByRole('button', { name: 'Dupliquer : Date 1' }).click();
  const calendar = page.getByRole('dialog');
  await calendar.getByRole('button', { name: /12 juin 2026/ }).click();
  await calendar.getByRole('button', { name: /20 juin 2026/ }).click();
  // The calendar fits the width of the screen.
  expect(
    await page.evaluate(
      `[...document.querySelectorAll('[role=dialog]')].every((one) => one.scrollWidth <= one.clientWidth)`,
    ),
  ).toBe(true);
  await calendar.getByRole('button', { name: 'Ajouter 2 dates' }).click();
  await expect(calendar).toBeHidden();
  await expect(page.getByRole('group', { name: 'Date 4' })).toBeVisible();
  await page.getByRole('button', { name: 'Enregistrer le contrat' }).click();
  await expect(item).toContainText('3 cachets · 7,5 h');

  await page.getByText('Filtrer', { exact: true }).click();
  await page.getByLabel('Employeur').selectOption(employer);
  await page.getByLabel('Libellé').pressSequentially('ecole');
  await expect(page).toHaveURL(/libelle=ecole/);
  await expect(item).toContainText('L’École des femmes');
  // Typed digit by digit, which the filter must not disturb.
  await page.getByRole('textbox', { name: 'À partir du' }).pressSequentially('07072026');
  await expect(page.getByRole('textbox', { name: 'À partir du' })).toHaveValue('07/07/2026');
  await expect(page.getByText('Aucun contrat ne correspond à ces filtres.')).toBeVisible();
  await page.getByRole('textbox', { name: 'À partir du' }).fill('2026-06-02');
  await expect(item).toBeVisible();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'À partir du' })).toHaveValue('02/06/2026');
  await expect(item).toBeVisible();
  await page.getByRole('link', { name: 'Effacer les filtres' }).click();
  await expect(page).toHaveURL('/contrats');

  await item.getByRole('link', { name: 'Modifier' }).click();
  await page.getByRole('button', { name: 'Supprimer le contrat' }).click();
  await dialog.getByRole('button', { name: 'Supprimer' }).click();
  await expect(page).toHaveURL('/contrats');
  await expect(item).toHaveCount(0);

  await removeEmployer();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: `Supprimer ${employer}` })).toHaveCount(0);
});
