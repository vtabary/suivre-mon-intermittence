import { readFile } from 'node:fs/promises';
import { expect, test } from './test.ts';

const dayFromNow = (count: number) =>
  new Date(Date.now() + count * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const formatMonth = (date: string) =>
  new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(date),
  );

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
        grossCents: day < dayFromNow(0) ? 20_000 : null,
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
      dailyAllowanceCents: 6000,
      paidLeaveWaitingDays: null,
      salaryWaitingDays: null,
      remainingDays: null,
      remainingOn: null,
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
  await expect(page.getByRole('heading', { name: 'Prochaine année en annexe 10' })).toBeVisible();
  const annexe = page.getByRole('region', { name: 'Prochaine année en annexe 10' });
  await expect(annexe.getByText('Provisoire', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Voir le détail du calcul' }).click();
  const drawer = page.getByRole('dialog', { name: 'Détail du calcul' });
  await expect(drawer.getByLabel('Détail des heures').getByRole('listitem')).toHaveCount(3);
  await expect(drawer.getByText('non validé par les services de France Travail')).toBeVisible();
  // Going back closes it, as people do on a phone.
  await page.goBack();
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL('/');

  const allowance = page.getByRole('region', { name: 'Allocation journalière estimée' });
  // The salary is low: the allowance is at its floor, less the pension contribution.
  await expect(allowance.getByText(/^4\d,\d\d\s€ net$/)).toBeVisible();
  await expect(allowance.getByText(/^1\sdate n’a pas de brut/)).toBeVisible();
  await allowance.getByRole('link', { name: 'Voir le calcul de l’allocation' }).click();
  const calculation = page.getByRole('dialog', { name: 'Calcul de l’allocation' });
  await expect(calculation.getByText(/relevé au plancher de l’annexe 10/)).toBeVisible();
  await expect(
    calculation.getByRole('region', { name: 'Jours non indemnisés au début du droit' }),
  ).toContainText(/Délai d’attente7\sjours au plus/);
  await expect(
    calculation.getByText('non validé par les services de France Travail'),
  ).toBeVisible();
  await page.goBack();
  await expect(calculation).toBeHidden();

  const month = dayFromNow(60).slice(0, 7);
  await page.getByRole('link', { name: / : 0\sh faites, 12\sh prévues$/ }).click();
  await expect(page).toHaveURL(new RegExp(`/contrats\\?du=${month}-01&au=${month}-\\d\\d$`));
  await expect(page.getByRole('group', { name: 'Vos contrats' }).getByRole('listitem')).toHaveCount(
    1,
  );
  await page.goBack();

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger en image' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^progression-.*\.png$/);
  const image = await readFile(await download.path());
  expect(image.subarray(1, 4).toString()).toBe('PNG');
  // Width of the image, in its header.
  expect(image.readUInt32BE(16)).toBe(1600);

  // No date is planned this month, and the days withheld at the start are over.
  await page.goto('/contrats/droits');
  const rights = page.getByRole('region', { name: 'Droit en cours' });
  await expect(rights.getByText(/^Estimation pour .* jours indemnisés, .* net/)).toBeVisible();
  await rights.getByRole('link', { name: 'Voir l’allocation mois par mois' }).click();
  const projection = page.getByRole('dialog', { name: 'Allocation mois par mois' });
  await expect(projection.getByText('Jours indemnisés', { exact: true })).toHaveCount(1);
  await projection
    .getByRole('button', { name: new RegExp(formatMonth(dayFromNow(-60)), 'i') })
    .click();
  // Two cachets: 24 ÷ 10 × 1,3 = 3,12.
  await expect(projection.getByText(/^−\s3\sjours$/)).toBeVisible();
  await page.goBack();
  await expect(projection).toBeHidden();
  await page.goto('/');
  const thisMonth = page.getByRole('region', { name: /^Allocation estimée pour / });
  await expect(thisMonth.getByText(/ brut, \d+\sjours indemnisés$/)).toBeVisible();
  await thisMonth.getByRole('link', { name: 'Voir l’allocation mois par mois' }).click();
  await expect(projection).toBeVisible();
  await page.goBack();
  await expect(projection).toBeHidden();
  await expect(page).toHaveURL('/');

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
