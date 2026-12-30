import { readFile } from 'node:fs/promises';
import { actOnContracts, choose, expect, test } from './test.ts';

test('marks a contract as paid, then exports them', async ({ page }, testInfo) => {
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
  await expect(item).toContainText('À payer');
  await page.getByRole('link', { name: /^Paiements/ }).click();
  const due = page.getByRole('region', { name: 'Reste à payer' });
  await expect(due).toContainText('301,00 €');
  const group = page.getByRole('region', { name, exact: true });
  await expect(group).toContainText('1 contrat');

  await choose(page, 'Employeur', name);
  const contracts = group.getByRole('listitem');
  await expect(contracts).toHaveCount(1);
  await page.getByRole('checkbox', { name: `Tous les contrats : ${name}` }).check();
  await page.getByRole('textbox', { name: 'Payés le' }).fill('2026-07-05');
  // The page fits the width of the screen.
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  );
  await page.getByRole('button', { name: 'Marquer comme payés' }).click();
  await expect(page.getByText('1 contrat marqué payé le 05/07/2026.')).toBeVisible();
  await expect(group).toHaveCount(0);

  await page.getByRole('button', { name: /^Payés/ }).click();
  await page.reload();
  await expect(contracts).toHaveCount(1);
  await contracts.first().getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Remettre à payer' }).click();
  await expect(page.getByText('1 contrat remis à payer.')).toBeVisible();
  await page.getByRole('button', { name: /^À payer/ }).click();
  await expect(group).toContainText('301,00 €');
  await expect(contracts).toHaveCount(1);

  // The gross is corrected from the list, which is then found again.
  await group.getByRole('link', { name: `Modifier ${name}` }).click();
  const gross = page.getByRole('textbox', { name: 'Brut en euros (facultatif)' });
  await gross.fill('200');
  await page.getByRole('button', { name: /^Enregistrer/ }).click();
  await expect(group).toContainText('400,00 €');
  await group.getByRole('link', { name: `Modifier ${name}` }).click();
  await gross.fill('150,50');
  await page.getByRole('button', { name: /^Enregistrer/ }).click();
  await expect(group).toContainText('301,00 €');

  await page.goto('/contrats');
  await page.getByRole('button', { name: /^(Plus de filtres|Filtres)$/ }).click();
  await page.getByRole('textbox', { name: 'À partir du' }).fill('2026-06-02');
  await page.getByRole('textbox', { name: 'Jusqu’au' }).fill('2026-06-02');
  await choose(page, 'Employeur', name);
  await expect(page.getByText(/avec 1 date : .* dans la période choisie/)).toBeVisible();
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  );
  const downloading = page.waitForEvent('download');
  await actOnContracts(page, 'Exporter les dates');
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('cachets-du-2026-06-02-au-2026-06-02.csv');
  expect(await readFile(await download.path(), 'utf8')).toBe(
    '\uFEFFDate;Employeur;Libellé;Base;Répétition;Heures;Annexe;Brut (€);Payé le;Début du contrat;Fin du contrat;Statut\r\n' +
      `02/06/2026;${name};;Cachet;Non;12;Annexe 10 (artistes);150,5;;01/06/2026;02/06/2026;Signé\r\n`,
  );

  await page.request.delete(`/api/contracts/${id}`, { headers });
  await page.request.delete(`/api/employers/${employerId}`, { headers });
});
