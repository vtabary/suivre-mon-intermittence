import { expect, pick, test } from './test.ts';

test('creates a date from the calendar, then finds it again', async ({ page }, testInfo) => {
  // Every test project uses the same account.
  const name = `Cirque ${testInfo.project.name}`;
  // The browser gives the origin that the server checks.
  const headers = { origin: new URL(testInfo.project.use.baseURL ?? '').origin };
  const employer = await page.request.post('/api/employers', {
    headers,
    data: { name, siret: null },
  });
  const { id: employerId } = (await employer.json()) as { id: string };
  const fitsWidth = () =>
    page.evaluate('document.documentElement.scrollWidth <= window.innerWidth');

  await page.goto('/');
  await page.getByRole('link', { name: 'Calendrier' }).click();
  await expect(page.locator('[aria-current=date]')).toBeVisible();
  await page.goto('/calendrier?mois=2025-03');
  await page.getByRole('link', { name: 'Mois précédent' }).click();
  await expect(page.getByRole('heading', { name: 'février 2025' })).toBeVisible();
  await page.getByRole('link', { name: /vendredi 14 février 2025/ }).click();
  await expect(page.getByRole('textbox', { name: 'Début du contrat' })).toHaveValue('14/02/2025');
  await pick(page, 'Employeur', name);
  await pick(page, 'Annexe', 'Annexe 10 (artistes)');
  await page.getByRole('button', { name: 'Enregistrer le contrat' }).click();

  await expect(page).toHaveURL('/calendrier?mois=2025-02');
  const day = page.getByRole('button', { name: /vendredi 14 février 2025/ });
  await expect(day).toHaveAccessibleName(new RegExp(name));
  await expect(page.getByText('Totaux du mois')).toBeVisible();
  expect(await fitsWidth()).toBe(true);

  // Neither the marks of the day nor the menu overflow on the narrowest screens.
  const size = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await fitsWidth()).toBe(true);
  const boxes = `[...document.querySelectorAll('td button > span, nav ul')]`;
  expect(await page.evaluate(`${boxes}.every((one) => one.scrollWidth <= one.clientWidth)`)).toBe(
    true,
  );
  if (size) await page.setViewportSize(size);

  await page.getByRole('link', { name: 'Année', exact: true }).click();
  const month = page
    .getByRole('list', { name: 'Mois' })
    .getByRole('link', { name: /février 2025/ });
  await expect(month).toContainText('1 cachet');
  expect(await fitsWidth()).toBe(true);
  await month.click();

  await day.click();
  await page.keyboard.press('Escape');
  await expect(day).toBeFocused();
  await day.click();
  await page.getByRole('dialog').getByRole('link', { name: 'Modifier' }).click();
  await page.getByRole('button', { name: 'Supprimer le contrat' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Supprimer' }).click();
  await expect(page).toHaveURL('/calendrier?mois=2025-02');
  await expect(page.getByRole('link', { name: /vendredi 14 février 2025/ })).toBeVisible();

  await page.request.delete(`/api/employers/${employerId}`, { headers });
});
