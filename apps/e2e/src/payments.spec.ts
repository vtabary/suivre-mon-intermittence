import { readFile } from 'node:fs/promises';
import { act, choose, expect, test } from './test.ts';

test('marks several dates as paid, then exports them', async ({ page }, testInfo) => {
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
  // In the side column of a large screen, or on the page itself on a phone.
  await page.getByRole('link', { name: /paiements$/i }).click();
  const summary = page.getByRole('button', { name: /^Reste à payer/ });
  await expect(summary).toContainText('301,00 € brut');
  await summary.click();
  const due = page.getByLabel('Reste à payer par employeur').getByRole('listitem');
  await expect(due.filter({ hasText: name })).toContainText('2 dates · 301,00 € brut');

  await choose(page, 'Employeur', name);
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

  await choose(page, 'Paiement', 'Payées');
  await page.reload();
  await expect(dates).toHaveCount(2);
  await dates.first().getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Remettre à payer' }).click();
  await summary.click();
  await expect(due.filter({ hasText: name })).toContainText('1 date · 150,50 € brut');

  await page.goto('/contrats');
  await act(page, 'Actions sur la liste', 'Exporter les dates');
  await page.getByRole('textbox', { name: 'À partir du' }).fill('2026-06-02');
  await page.getByRole('textbox', { name: 'Jusqu’au' }).fill('2026-06-02');
  await choose(page, 'Employeur', name);
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  );
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger le fichier CSV' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('cachets-du-2026-06-02-au-2026-06-02.csv');
  expect(await readFile(await download.path(), 'utf8')).toBe(
    '\uFEFFDate;Employeur;Libellé;Base;Répétition;Heures;Annexe;Brut (€);Payé le;Début du contrat;Fin du contrat;Statut\r\n' +
      `02/06/2026;${name};;Cachet;Non;12;Annexe 10 (artistes);150,5;;01/06/2026;02/06/2026;Signé\r\n`,
  );

  await page.request.delete(`/api/contracts/${id}`, { headers });
  await page.request.delete(`/api/employers/${employerId}`, { headers });
});
