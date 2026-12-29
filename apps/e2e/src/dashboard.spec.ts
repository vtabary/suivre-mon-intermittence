import { readFile } from 'node:fs/promises';
import { act, expect, test } from './test.ts';

const dayFromNow = (count: number) =>
  new Date(Date.now() + count * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

test('shows the hours of the next rights, and their anniversary', async ({ page }, testInfo) => {
  // The browser gives the origin that the server checks.
  const headers = { origin: new URL(testInfo.project.use.baseURL ?? '').origin };
  const create = async (path: string, data: object) => {
    const response = await page.request.post(path, { headers, data });
    expect(response.status()).toBe(201);
    return `${path}/${((await response.json()) as { id: string }).id}`;
  };
  const employer = await create('/api/employers', {
    name: `Opéra ${testInfo.project.name}`,
    siret: null,
  });
  const contract = (day: string, count: number) =>
    create('/api/contracts', {
      employerId: employer.split('/').at(-1),
      label: '',
      annexe: '10',
      status: 'signed',
      startDate: day,
      endDate: day,
      entries: Array.from({ length: count }, () => ({
        date: day,
        basis: 'day',
        hours: null,
        rehearsal: false,
        grossCents: null,
      })),
    });
  const anniversary = dayFromNow(100);
  const created = [
    await contract(dayFromNow(-60), 2),
    await contract(dayFromNow(60), 1),
    await create('/api/entitlements', {
      annexe: '10',
      contractEndDate: dayFromNow(-265),
      anniversaryDate: anniversary,
      dailyAllowanceCents: null,
    }),
    employer,
  ];

  await page.goto('/');
  await expect(page.getByText('dans 100 jours')).toBeVisible();
  const figure = (name: string) =>
    page.locator('dl > div').filter({ has: page.getByText(name, { exact: true }) });
  await expect(figure('Faites')).toContainText('24 h');
  await expect(figure('Prévues')).toContainText('12 h');
  await expect(figure('Manquantes')).toContainText('471 h');
  await expect(page.getByText(/^72 % de la période/)).toBeVisible();
  await page.getByRole('button', { name: 'Détail du calcul' }).click();
  await expect(page.getByLabel('Détail des heures').getByRole('listitem')).toHaveCount(3);
  await expect(page.getByText('non validé par les services de France Travail')).toHaveCount(3);
  await expect(page.getByText(/^Annexe 10 : 36\sh, annexe 8 : 0\sh$/)).toBeVisible();
  await expect(page.getByText('Provisoire', { exact: true })).toBeVisible();

  const downloading = page.waitForEvent('download');
  await act(page, 'Actions sur vos heures', 'Télécharger en image (PNG)');
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^progression-.*\.png$/);
  const image = await readFile(await download.path());
  expect(image.subarray(1, 4).toString()).toBe('PNG');
  // Width of the image, in its header.
  expect(image.readUInt32BE(16)).toBe(1600);

  // Neither page overflows on the narrowest screens.
  await page.setViewportSize({ width: 320, height: 640 });
  const fitsWidth = () =>
    page.evaluate('document.documentElement.scrollWidth <= window.innerWidth');
  expect(await fitsWidth()).toBe(true);
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.goto(`/calendrier?mois=${anniversary.slice(0, 7)}`);
  await expect(page.getByRole('link', { name: /, date anniversaire$/ })).toBeVisible();

  // The employer comes last: it cannot be deleted while a contract uses it.
  for (const path of created) await page.request.delete(path, { headers });
});
