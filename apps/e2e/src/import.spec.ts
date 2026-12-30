import { actOnContracts, expect, test } from './test.ts';

test('imports contracts from a table', async ({ page }, testInfo) => {
  // Every test project uses the same account.
  const name = `Import ${testInfo.project.name}`;
  await page.goto('/contrats');
  await actOnContracts(page, 'Importer des contrats');
  const table = page.getByLabel('Ou tableau copié depuis un tableur');
  const check = page.getByRole('button', { name: 'Vérifier le tableau' });
  const bounds = '01/03/2026\t02/03/2026';
  const lines = [
    'Date\tEmployeur\tHeures\tBrut\tDébut du contrat\tFin du contrat',
    `01/03/2026\t${name}\t\t150,50\t${bounds}`,
    `02/03/2026\t${name}\t\t150,50\t${bounds}`,
  ];

  await table.fill([...lines, `demain\t${name}`].join('\n'));
  await check.click();
  await expect(page.getByRole('alert')).toContainText('Ligne 4');

  await table.fill([...lines, `15/03/2026\t${name}\t7,5`].join('\n'));
  await check.click();
  await expect(page.getByRole('combobox', { name })).toContainText('Créer cet employeur');
  // The page fits the width of the screen, whatever the length of the lines.
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true,
  );
  await page.getByRole('button', { name: 'Importer 2 contrats (3 dates)' }).click();
  await expect(page.getByText('2 contrats importés.')).toBeVisible();

  await page.getByRole('link', { name: 'Retour aux contrats' }).click();
  const items = page.getByLabel('Vos contrats').getByRole('listitem').filter({ hasText: name });
  await expect(items).toHaveCount(2);
  await expect(items.filter({ hasText: '2 cachets' }).filter({ hasText: '301,00 €' })).toHaveCount(
    1,
  );

  // Leaves the account as it was for the other tests.
  const headers = { origin: new URL(testInfo.project.use.baseURL ?? '').origin };
  const employers = (await (await page.request.get('/api/employers')).json()) as {
    id: string;
    name: string;
  }[];
  const employerId = employers.find((one) => one.name === name)?.id ?? '';
  const contracts = (await (await page.request.get('/api/contracts')).json()) as {
    id: string;
    employerId: string;
  }[];
  for (const { id } of contracts.filter((one) => one.employerId === employerId)) {
    await page.request.delete(`/api/contracts/${id}`, { headers });
  }
  await page.request.delete(`/api/employers/${employerId}`, { headers });
});
