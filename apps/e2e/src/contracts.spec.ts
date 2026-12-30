import { openFromMenu } from './account.ts';
import { choose, expect, test } from './test.ts';

test('enters a date, changes it, then deletes it', async ({ page }, testInfo) => {
  // Every test project uses the same account.
  const employer = `Festival ${testInfo.project.name}`;
  await page.goto('/employeurs');
  await page.getByRole('link', { name: 'Ajouter un employeur' }).click();
  await page.getByLabel('Nom').fill(employer);
  await page.getByRole('button', { name: 'Ajouter' }).click();
  await expect(page.getByRole('link', { name: `Modifier ${employer}` })).toBeVisible();

  await page.getByRole('link', { name: 'Contrats' }).click();
  await page.getByRole('link', { name: 'Ajouter un contrat' }).click();
  await choose(page, 'Employeur', employer);
  const drawer = page.getByRole('dialog', { name: /un contrat|le contrat/ });
  await drawer.getByLabel('Libellé').fill('L’École des femmes');
  await choose(page, 'Annexe', 'Annexe 10 (artistes)');
  await page.getByRole('textbox', { name: 'Début du contrat' }).fill('2026-06-01');
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue('01/06/2026');
  await page.getByLabel('Brut en euros').fill('150,50');
  // The form fits the width of the screen.
  const fitsWidth = `[document.documentElement, ...document.querySelectorAll('[data-slot=drawer-content] > header + div')].every((one) => one.scrollWidth <= one.clientWidth)`;
  expect(await page.evaluate(fitsWidth)).toBe(true);
  await page.getByRole('button', { name: 'Enregistrer le contrat' }).click();

  const item = page.getByLabel('Vos contrats').getByRole('listitem').filter({ hasText: employer });
  await expect(item).toContainText('1 cachet150,50 €');

  // An employer that is used cannot be deleted.
  const dialog = page.getByRole('alertdialog');
  const removal = page.getByRole('button', { name: `Supprimer ${employer}` });
  await openFromMenu(page, 'Employeurs');
  const used = page.getByLabel('Vos employeurs').getByRole('listitem');
  await expect(used.filter({ hasText: employer })).toContainText('1 contrat');
  await expect(removal).toBeDisabled();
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
  await page.getByRole('button', { name: 'Ajouter une date' }).click();
  const second = page.getByRole('group', { name: 'Date 2' });
  await expect(second.getByLabel('Date', { exact: true })).toBeFocused();
  await second.getByLabel('Date', { exact: true }).fill('2026-06-02');
  await choose(second, 'Déclaration', 'Nombre d’heures');
  await second.getByLabel('Heures').fill('7,5');
  await page.getByRole('button', { name: 'Enregistrer le contrat' }).click();
  await expect(page).toHaveURL('/contrats');
  await page.reload();
  await expect(item).toContainText('1 cachet · 7,5 hbrut à compléter');

  // Going back closes the drawer, and a click beside it does not.
  await item.getByRole('link', { name: 'Modifier' }).click();
  await expect(drawer).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(drawer).toBeVisible();
  await page.goBack();
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL('/contrats');

  // Several dates at once, in the calendar.
  await item.getByRole('link', { name: 'Modifier' }).click();
  await page.getByRole('textbox', { name: 'Fin du contrat' }).fill('2026-06-30');
  await page.getByRole('button', { name: 'Dupliquer : Date 1' }).click();
  const calendar = page.getByRole('dialog', { name: 'Dupliquer : Date 1' });
  await calendar.getByRole('button', { name: /12 juin 2026/ }).click();
  await calendar.getByRole('button', { name: /20 juin 2026/ }).click();
  // The calendar fits the width of the screen.
  const box = `document.querySelector('[data-slot=dialog-content]')`;
  expect(await page.evaluate(`${box}.scrollWidth <= ${box}.clientWidth`)).toBe(true);
  await calendar.getByRole('button', { name: 'Ajouter 2 dates' }).click();
  await expect(calendar).toBeHidden();
  await expect(page.getByRole('group', { name: 'Date 4' })).toBeVisible();
  await page.getByRole('button', { name: 'Enregistrer le contrat' }).click();
  await expect(item).toContainText('3 cachets · 7,5 h');
  await expect(drawer).toBeHidden();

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
  await removal.click();
  await dialog.getByRole('button', { name: 'Supprimer' }).click();
  await expect(dialog).toBeHidden();
  await expect(removal).toHaveCount(0);
});
