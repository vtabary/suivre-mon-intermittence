import { openFromMenu } from './account.ts';
import { act, choose, expect, pick, test } from './test.ts';

test('enters a date, changes it, then deletes it', async ({ page }, testInfo) => {
  // Every test project uses the same account.
  const employer = `Festival ${testInfo.project.name}`;
  await page.goto('/contrats');
  await page.getByRole('link', { name: 'Ajouter un contrat' }).click();
  await page.getByLabel('Libellé').fill('L’École des femmes');
  // The employer is added on the way, without losing what is typed.
  await page.getByRole('link', { name: 'Ajouter un employeur' }).click();
  const drawer = page.getByRole('dialog', { name: 'Ajouter un employeur' });
  await drawer.getByLabel('Nom').fill(employer);
  await drawer.getByRole('button', { name: 'Ajouter' }).click();
  await expect(drawer).toBeHidden();
  await expect(page.getByRole('radio', { name: employer })).toBeChecked();
  await expect(page.getByLabel('Libellé')).toHaveValue('L’École des femmes');
  await pick(page, 'Annexe', 'Annexe 10 (artistes)');
  await page.getByRole('textbox', { name: 'Début du contrat' }).fill('2026-06-01');
  // The calendar goes to the month of the start.
  const days = page.getByRole('group', { name: 'Jours travaillés' });
  await days.getByRole('button', { name: / 1 juin 2026/ }).click();
  await expect(page.getByRole('textbox', { name: 'Fin du contrat' })).toHaveValue('01/06/2026');
  await page.getByLabel('Brut en euros').fill('150,50');
  // The form fits the width of the screen.
  const fitsWidth = 'document.documentElement.scrollWidth <= window.innerWidth';
  expect(await page.evaluate(fitsWidth)).toBe(true);
  await page.getByRole('button', { name: 'Enregistrer le contrat' }).click();

  const item = page.getByLabel('Vos contrats').getByRole('listitem').filter({ hasText: employer });
  await expect(item).toContainText('1 cachet150,50 €');

  // An employer that is used cannot be deleted.
  const dialog = page.getByRole('alertdialog');
  const edition = page.getByRole('link', { name: `Modifier ${employer}` });
  const removal = page.getByRole('button', { name: 'Supprimer l’employeur' });
  await openFromMenu(page, 'Employeurs');
  const used = page.getByLabel('Vos employeurs').getByRole('listitem');
  await expect(used.filter({ hasText: employer })).toContainText('1 contrat');
  expect(await page.evaluate(fitsWidth)).toBe(true);
  await edition.click();
  await expect(removal).toBeDisabled();
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(removal).toBeHidden();
  await page.getByRole('link', { name: `1 contrat avec ${employer}` }).click();
  await expect(page).toHaveURL(/\/contrats\?employeur=/);
  await expect(item).toHaveCount(1);
  await page.getByRole('link', { name: 'Effacer les filtres' }).click();

  await item.getByRole('link', { name: 'Modifier' }).click();
  await page.getByRole('textbox', { name: 'Fin du contrat' }).fill('');
  await page.getByRole('button', { name: 'Ouvrir le calendrier : Fin du contrat' }).click();
  const picker = page.getByRole('dialog', { name: 'Calendrier : Fin du contrat' });
  await choose(picker, "Choisir l'année", '2026');
  await choose(picker, 'Choisir le mois', 'juin');
  await picker
    .getByRole('button', { name: /2 juin 2026/ })
    .first()
    .click();
  await expect(page.getByRole('textbox', { name: 'Fin du contrat' })).toHaveValue('02/06/2026');
  await days.getByRole('button', { name: / 2 juin 2026/ }).click();
  await page.getByRole('button', { name: 'Régler une date à part' }).click();
  await page.getByRole('button', { name: 'Régler à part : 2 juin 2026' }).click();
  const second = page.getByRole('group', { name: '2 juin 2026' });
  await second.getByText('Nombre d’heures', { exact: true }).click();
  await second.getByRole('textbox', { name: 'Heures' }).fill('7,5');
  await second.getByLabel('Brut en euros').fill('');
  await expect(page.getByLabel('Résumé du contrat')).toContainText('1 cachet · 7,5 h, soit 19,5 h');
  expect(await page.evaluate(fitsWidth)).toBe(true);
  await page.getByRole('button', { name: 'Enregistrer le contrat' }).click();
  await expect(page).toHaveURL('/contrats');
  await page.reload();
  await expect(item).toContainText('1 cachet · 7,5 hbrut à compléter');

  // The dates unfold in the list, instead of opening the form.
  await item.getByRole('button', { name: /^Dates du contrat/ }).click();
  const dates = page.getByRole('list', { name: 'Dates du contrat' }).getByRole('listitem');
  await expect(dates).toHaveCount(2);
  await expect(dates.first()).toContainText('150,50 €');
  await expect(page).toHaveURL('/contrats');
  expect(await page.evaluate(fitsWidth)).toBe(true);
  await item
    .first()
    .getByRole('button', { name: /^Dates du contrat/ })
    .click();
  await expect(dates).toHaveCount(0);

  // Going back leaves the form without saving. It closes a drawer first.
  await item.getByRole('link', { name: 'Modifier' }).click();
  const title = page.getByRole('heading', { name: 'Modifier le contrat' });
  await expect(title).toBeVisible();
  await page.getByRole('link', { name: 'Ajouter un employeur' }).click();
  await expect(drawer).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(drawer).toBeVisible();
  await page.goBack();
  await expect(drawer).toBeHidden();
  await expect(title).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL('/contrats');

  // Several dates at once, in the calendar.
  await item.getByRole('link', { name: 'Modifier' }).click();
  await page.getByRole('textbox', { name: 'Fin du contrat' }).fill('2026-06-30');
  await days.getByRole('button', { name: /12 juin 2026/ }).click();
  await days.getByRole('button', { name: /20 juin 2026/ }).click();
  await expect(page.getByRole('textbox', { name: 'Fin du contrat' })).toHaveValue('30/06/2026');
  await act(page, 'Actions sur la date : 20 juin 2026', 'Dupliquer sur le même jour');
  await page.getByRole('button', { name: 'Enregistrer le contrat' }).click();
  await expect(item).toContainText('4 cachets · 7,5 h');

  await page.getByRole('button', { name: /filtres$/i }).click();
  await choose(page, 'Employeur', employer);
  await page.getByRole('searchbox', { name: 'Employeur ou libellé' }).pressSequentially('ecole');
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

  await openFromMenu(page, 'Employeurs');
  await edition.click();
  await removal.click();
  await dialog.getByRole('button', { name: 'Supprimer' }).click();
  await expect(dialog).toBeHidden();
  await expect(removal).toHaveCount(0);
  await expect(edition).toHaveCount(0);
});
