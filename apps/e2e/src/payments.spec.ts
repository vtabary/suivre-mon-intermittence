import { expect, test } from './test.ts';

test('marks several dates as paid', async ({ page }, testInfo) => {
  // Every test project uses the same account.
  const name = `Compagnie ${testInfo.project.name}`;
  const day = { basis: 'day', hours: null, rehearsal: false, grossCents: 15_050 };
  // The browser gives the origin that the server checks.
  const headers = { origin: new URL(testInfo.project.use.baseURL ?? '').origin };
  const employer = await page.request.post('/api/employers', {
    headers,
    data: { name, siret: null },
  });
  const { id: employerId } = (await employer.json()) as { id: string };
  const created = await page.request.post('/api/contracts', {
    headers,
    data: {
      employerId,
      label: '',
      annexe: '10',
      status: 'signed',
      startDate: '2026-06-01',
      endDate: '2026-06-02',
      entries: ['2026-06-01', '2026-06-02'].map((date) => ({ ...day, date })),
    },
  });
  expect(created.status()).toBe(201);
  const { id } = (await created.json()) as { id: string };

  await page.goto('/contrats');
  const item = page.getByLabel('Vos contrats').getByRole('listitem').filter({ hasText: name });
  await expect(item).toContainText('Terminé');
  await expect(item).toContainText('À payer');
  await page.getByRole('link', { name: 'Suivre les paiements' }).click();
  const due = page.getByLabel('Reste à payer par employeur').getByRole('listitem');
  await expect(due.filter({ hasText: name })).toContainText('2 dates · 301,00 € brut');

  await page.getByLabel('Employeur', { exact: true }).selectOption(name);
  const dates = page.getByRole('list', { name: 'Dates', exact: true }).getByRole('listitem');
  await expect(dates).toHaveCount(2);
  await page.getByLabel('Tout sélectionner').check();
  await page.getByRole('textbox', { name: 'Payées le' }).fill('2026-07-05');
  // The page fits the width of the screen.
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  );
  await page.getByRole('button', { name: 'Marquer comme payées' }).click();
  await expect(page.getByText('2 dates marquées payées le 05/07/2026.')).toBeVisible();
  await expect(due.filter({ hasText: name })).toHaveCount(0);

  await page.getByLabel('Paiement', { exact: true }).selectOption('Payées');
  await page.reload();
  await expect(dates).toHaveCount(2);
  await dates.first().getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Remettre à payer' }).click();
  await expect(due.filter({ hasText: name })).toContainText('1 date · 150,50 € brut');

  await page.request.delete(`/api/contracts/${id}`, { headers });
  await page.request.delete(`/api/employers/${employerId}`, { headers });
});
