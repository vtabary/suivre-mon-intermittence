import type { Contract, CreditedPeriod, Employer, Entitlement, Onboarding } from '@smi/schemas';
import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '@/lib/query-client';
import { routes } from '@/routes';

// Before the imports: the client of Better Auth keeps the `fetch` that it finds.
const fetchMock = vi.hoisted(() => {
  const mock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', mock);
  return mock;
});

const screenSize = vi.hoisted(() => ({ isWide: true }));
vi.mock('@/lib/media', () => ({ useWideScreen: () => screenSize.isWide }));

/** What the fake server keeps. */
let onboarding: Onboarding | null;
let entitlements: Entitlement[];
let contracts: Contract[];
let employers: Employer[];
let periods: CreditedPeriod[];
/** Requests that changed something. */
let sent: { name: string; body: unknown }[];
/** Requests that the server refuses. */
let refused: string[];

const user = { id: '1', email: 'camille@example.org', role: 'member', emailVerified: true };
const session = { id: 'a', token: 'a', userAgent: null, updatedAt: '2026-12-28T10:00:00.000Z' };
const signInOptions = {
  setupRequired: false,
  openRegistration: false,
  captcha: false,
  turnstile: false,
  oidc: null,
  emailEnabled: false,
  passkeyOrigin: null,
  matomo: null,
};

interface ImportBody {
  contracts: (Omit<Contract, 'employerId'> & { employer: { id?: string; name?: string } })[];
}

function read(path: string): unknown {
  switch (path) {
    case '/api/auth/get-session':
      return { session, user };
    case '/api/sign-in-options':
      return signInOptions;
    case '/api/profile':
      return { birthDate: null, alsaceMoselle: false, csgRate: 'standard' };
    case '/api/onboarding':
      return { onboarding };
    case '/api/entitlements':
      return entitlements;
    case '/api/contracts':
      return contracts;
    case '/api/employers':
      return employers;
    case '/api/credited-periods':
      return periods;
    default:
      throw new Error(`Unexpected request: ${path}`);
  }
}

function write(name: string, path: string, body: unknown): Response {
  const id = path.split('/').at(-1) ?? '';
  if (name === 'PUT /api/onboarding') {
    onboarding = body as Onboarding;
    return Response.json(onboarding);
  }
  if (name === 'POST /api/contracts/import') {
    for (const { employer, ...values } of (body as ImportBody).contracts) {
      const employerId = employer.id ?? `e${String(employers.length)}`;
      if (employer.name)
        employers = [...employers, { id: employerId, name: employer.name, siret: null }];
      const entries = values.entries.map((entry) => ({ ...entry, id: entry.date }));
      const added = { ...values, id: `c${String(contracts.length)}`, employerId, entries };
      contracts = [{ ...added, createdAt: '2026-12-28T10:00:00.000Z' }, ...contracts];
    }
    return new Response(null, { status: 204 });
  }
  if (path.startsWith('/api/entitlements')) {
    const saved = { ...(body as Entitlement), id: 'r' };
    entitlements = name.startsWith('DELETE')
      ? entitlements.filter((one) => one.id !== id)
      : [saved];
    return Response.json(saved);
  }
  if (path.startsWith('/api/credited-periods')) {
    const isNew = name.startsWith('POST');
    const saved = { ...(body as CreditedPeriod), id: isNew ? `p${String(periods.length)}` : id };
    periods = periods.filter((one) => one.id !== id);
    if (!name.startsWith('DELETE')) periods = [...periods, saved];
    return Response.json(saved);
  }
  contracts = contracts.filter((one) => one.id !== id);
  return new Response(null, { status: 204 });
}

beforeEach(() => {
  // Only the date is frozen.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-28T12:00:00') });
  screenSize.isWide = true;
  onboarding = null;
  entitlements = [];
  contracts = [];
  employers = [];
  periods = [];
  sent = [];
  refused = [];
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockImplementation((target, init) => {
    const { pathname } = new URL(
      target instanceof Request ? target.url : target,
      window.location.origin,
    );
    const method = init?.method ?? 'GET';
    if (method === 'GET') return Promise.resolve(Response.json(read(pathname)));
    const name = `${method} ${pathname}`;
    if (refused.includes(name)) {
      return Promise.resolve(Response.json({ code: 'INVALID_REQUEST' }, { status: 400 }));
    }
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
    sent.push({ name, body });
    return Promise.resolve(write(name, pathname, body));
  });
});

function open(path = '/') {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

const title = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name });
const press = async (name: string | RegExp) =>
  userEvent.click(await screen.findByRole('button', { name }));
const pick = async (name: string | RegExp) =>
  userEvent.click(await screen.findByRole('radio', { name }));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: label }), { target: { value } });
const aside = () => within(screen.getByRole('complementary'));

const current: Entitlement = {
  id: 'r',
  annexe: '10',
  contractEndDate: '2026-03-14',
  anniversaryDate: '2027-03-14',
  dailyAllowanceCents: 5640,
  paidLeaveWaitingDays: null,
  salaryWaitingDays: null,
  remainingDays: null,
  remainingOn: null,
};
const contract: Contract = {
  id: 'c',
  employerId: 'e',
  label: '',
  annexe: '8',
  status: 'signed',
  startDate: '2026-11-02',
  endDate: '2026-11-02',
  createdAt: '2026-12-01T10:00:00.000Z',
  paidOn: null,
  entries: [
    { id: 'x', date: '2026-11-02', basis: 'hours', hours: 8, rehearsal: false, grossCents: null },
  ],
};

describe('assistant of the first use', () => {
  it('goes from the situation to the result, and saves each step', async () => {
    open();
    await title('Bienvenue');
    expect(aside().getByText(/507\sh à réunir/)).toBeDefined();
    await press('Continuer');
    expect(screen.getByRole('alert').textContent).toContain('Choisissez la réponse');
    await pick(/droit d’intermittent en cours/);
    await press('Continuer');

    await title('Votre droit en cours');
    type('Fin de contrat retenue', '14/03/2025');
    expect(screen.getByRole('alert').textContent).toContain('est passée');
    type('Fin de contrat retenue', '14/03/2026');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText(/comptent à partir du 15 mars 2026/)).toBeDefined();
    expect(aside().getByText('14 mars 2027')).toBeDefined();
    type('Allocation journalière brute, en euros (facultatif)', '56,40');
    await press('Continuer');
    expect(screen.getByRole('alert').textContent).toContain('annexe');
    await pick('Artiste, annexe 10');
    await press('Continuer');

    await title('Vos contrats depuis le 15 mars 2026');
    const { id, ...body } = current;
    expect(id).toBe('r');
    expect(sent.find(({ name }) => name === 'POST /api/entitlements')?.body).toEqual(body);
    type('Employeur', 'Compagnie du Phare');
    await press(/^lundi 7 décembre 2026/);
    await press(/^mardi 29 décembre 2026/);
    // The gauge counts the contract before it is added.
    expect(aside().getByText(/^24\sh sur 507/)).toBeDefined();
    await press('Ajouter ce contrat');
    expect(await screen.findByRole('heading', { name: /^1\scontrat ajouté$/ })).toBeDefined();
    expect(
      screen.getByRole('button', { name: /^lundi 7 décembre 2026, déjà saisi/ }),
    ).toBeDefined();
    expect(contracts[0]).toMatchObject({ startDate: '2026-12-07', endDate: '2026-12-29' });

    // What is typed is added too before going on.
    await press('Compagnie du Phare');
    await pick('Technicien, annexe 8');
    await press(/^mercredi 9 décembre 2026/);
    await press('Continuer');
    expect(screen.getByRole('alert').textContent).toContain('nombre d’heures');
    type('Heures par jour', '7,5');
    await press('Continuer');

    await title('Avez-vous eu une absence ou une formation ?');
    expect(contracts).toHaveLength(2);
    expect(employers).toHaveLength(1);
    expect(screen.getByRole('button', { name: /^Rien à signaler/ })).toBeDefined();
    await userEvent.click(screen.getByRole('checkbox', { name: /^Congé/ }));
    type('Du', '01/09/2026');
    type('Au', '05/09/2026');
    await press('Voir mon résultat');
    expect(screen.getByRole('alert').textContent).toContain('nature du congé');
    await pick('Paternité');
    await press('Voir mon résultat');

    await title('Tout est prêt');
    expect(periods).toMatchObject([{ kind: 'sickness', startDate: '2026-09-01' }]);
    expect(screen.getByText(/à votre date anniversaire, le 14 mars 2027/)).toBeDefined();
    expect(onboarding?.step).toBe('done');

    // The answers are still there, and are not added twice.
    await press('Revenir à mes réponses');
    await title(/^Avez-vous eu/);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Paternité' })).toHaveProperty(
      'ariaChecked',
      'true',
    );
    await userEvent.click(screen.getByRole('checkbox', { name: /^Congé/ }));
    await press(/^Rien à signaler/);
    await title('Tout est prêt');
    expect(periods).toEqual([]);

    await userEvent.click(screen.getByRole('link', { name: 'Aller à mon accueil' }));
    await title('Accueil');
    expect(await screen.findByText('Voir le détail du calcul')).toBeDefined();
  });

  it('can be left, then resumed from the home page', async () => {
    const router = open();
    await press('Terminer plus tard');
    await title('Accueil');
    expect(onboarding).toEqual({ step: 'situation', situation: null, trade: null });
    expect(screen.getByRole('heading', { name: /Il reste quatre étapes/ })).toBeDefined();
    await userEvent.click(screen.getByRole('link', { name: 'Reprendre la saisie' }));
    await pick(/premières 507/);
    await press('Continuer');
    await title(/^Vos contrats depuis le 29 déc. 2025/);
    expect(screen.getByRole('button', { name: 'Situation' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Droit' })).toBeNull();
    await press('Passer cette étape');
    await title(/^Avez-vous eu/);
    await press('Retour');
    await title(/^Vos contrats/);
    // The next step is done, and can be opened again. The result is not.
    await router.navigate('/bienvenue/resultat');
    await title(/^Avez-vous eu/);
  });

  it('tells which steps are left, and that the rights were passed over', async () => {
    onboarding = { step: 'right', situation: 'current', trade: '10' };
    open('/bienvenue/droit');
    await title('Votre droit en cours');
    await press('Passer cette étape');
    await title(/^Vos contrats/);
    expect(entitlements).toEqual([]);
    await press('Terminer plus tard');
    await screen.findByRole('heading', { name: /Il reste deux étapes/ });
    expect(screen.getByText(/Droit en cours, à compléter plus tard/)).toBeDefined();
  });

  it('asks for the days left of rights of the general scheme', async () => {
    onboarding = { step: 'right', situation: 'general', trade: '10' };
    open('/bienvenue/droit');
    await title('Votre droit au chômage');
    type('Fin de contrat retenue', '10/04/2026');
    type('Jours d’indemnisation restants', '240');
    type('À la date du', '28/12/2026');
    expect(screen.getByText(/^Fin de droits au plus tôt/)).toBeDefined();
    await press('Continuer');
    await title(/^Vos contrats depuis le 11 avr. 2026/);
    expect(entitlements).toMatchObject([{ annexe: 'general', remainingDays: 240 }]);
    await press('Passer cette étape');
    await press(/^Rien à signaler/);
    await title('Tout est prêt');
    expect(screen.getByRole('heading', { name: /^Droit d’option : il manque/ })).toBeDefined();
  });

  it('changes the anniversary, and the rights that were already saved', async () => {
    onboarding = { step: 'contracts', situation: 'current', trade: '10' };
    entitlements = [current];
    open('/bienvenue/droit');
    await press('Modifier la date anniversaire');
    type('Date anniversaire', '30/04/2027');
    await press('Continuer');
    await title(/^Vos contrats/);
    expect(sent[0]).toMatchObject({
      name: 'PUT /api/entitlements/r',
      body: { anniversaryDate: '2027-04-30', dailyAllowanceCents: 5640 },
    });
  });

  it('can go back to any step that is done, and change the trade', async () => {
    onboarding = { step: 'absences', situation: 'first', trade: '10' };
    open('/bienvenue/absences');
    await title(/^Avez-vous eu/);
    await press('Situation');
    await title('Bienvenue');
    await pick('Technicien');
    await press('Continuer');
    await title(/^Vos contrats/);
    expect(onboarding).toEqual({ step: 'absences', situation: 'first', trade: '8' });
  });

  it('shows the hours next to the button on a phone', async () => {
    screenSize.isWide = false;
    onboarding = { step: 'contracts', situation: 'first', trade: '10' };
    open('/bienvenue/contrats');
    await title(/^Vos contrats/);
    expect(screen.getByText('Étape 2 sur 3')).toBeDefined();
    expect(screen.queryByRole('complementary')).toBeNull();
    type('Employeur', 'Compagnie du Phare');
    await pick('Nombre d’heures');
    type('Heures par jour', '8');
    await press(/^lundi 7 décembre 2026/);
    await press(/^mardi 8 décembre 2026/);
    expect(screen.getByText(/^16\sh sur 507/)).toBeDefined();
    // A second touch takes the day away.
    await press(/^mardi 8 décembre 2026/);
    expect(screen.getByText(/^8\sh sur 507/)).toBeDefined();
    await press('Continuer');

    await title(/^Avez-vous eu/);
    expect(contracts[0]?.entries).toMatchObject([{ basis: 'hours', hours: 8 }]);
    await userEvent.click(screen.getByRole('checkbox', { name: /^Formation/ }));
    type('Du', '01/09/2026');
    type('Au', '03/09/2026');
    type('Heures', '21');
    await press('Étape précédente');
    await title(/^Vos contrats/);
    await press('Continuer');
    await press('Voir mon résultat');
    await title('Tout est prêt');
    // The training counts too.
    expect(screen.getByText(/^29\sh$/)).toBeDefined();
  });

  it('refuses a first opening with rights, until they are deleted', async () => {
    onboarding = { step: 'contracts', situation: 'current', trade: '10' };
    entitlements = [current];
    open('/bienvenue');
    await pick(/premières 507/);
    await press('Continuer');
    expect(screen.getAllByRole('alert').at(-1)?.textContent).toContain('Supprimez d’abord');
    await press('Supprimer le droit saisi');
    const dialog = within(screen.getByRole('alertdialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Supprimer' }));
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
    await press('Continuer');
    await title(/^Vos contrats/);
    expect(entitlements).toEqual([]);
  });

  it('removes a contract, and explains a refusal of the server', async () => {
    onboarding = { step: 'contracts', situation: 'first', trade: '8' };
    employers = [{ id: 'e', name: 'Studio Marelle', siret: null }];
    contracts = ['a', 'b', 'c', 'd'].map((id) => ({ ...contract, id }));
    refused = ['POST /api/contracts/import'];
    open('/bienvenue/contrats');
    await press('Voir les 4 contrats');
    expect(screen.getAllByRole('button', { name: /^Supprimer Studio Marelle/ })).toHaveLength(4);
    await press('Réduire la liste');
    await userEvent.click(
      screen.getAllByRole('button', { name: /^Supprimer Studio Marelle/ })[0] as Element,
    );
    const dialog = within(screen.getByRole('alertdialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Supprimer' }));
    await screen.findByRole('heading', { name: /^3\scontrats ajoutés$/ });

    await press('Studio Marelle');
    await pick('Artiste, annexe 10');
    await press(/^lundi 7 décembre 2026/);
    await press('Ajouter ce contrat');
    expect((await screen.findByRole('alert')).textContent).toContain('incorrectes');
  });
});

describe('home page', () => {
  it('does not open the assistant for an account that is already used', async () => {
    employers = [{ id: 'e', name: 'Studio Marelle', siret: null }];
    contracts = [contract];
    open();
    expect(await screen.findByText('Voir le détail du calcul')).toBeDefined();
    expect(screen.queryByText('Reprendre la saisie')).toBeNull();
  });

  it('shows the hours once there are contracts, and the rest can be ignored', async () => {
    onboarding = { step: 'absences', situation: 'current', trade: '8' };
    employers = [{ id: 'e', name: 'Studio Marelle', siret: null }];
    entitlements = [current];
    contracts = [contract];
    open();
    expect(await screen.findByText('Voir le détail du calcul')).toBeDefined();
    const card = within(screen.getByRole('region', { name: 'Configuration à terminer' }));
    expect(card.getByText(/Absences et formations/)).toBeDefined();
    await userEvent.click(card.getByRole('button', { name: 'Ignorer' }));
    await waitFor(() => {
      expect(screen.queryByText('Reprendre la saisie')).toBeNull();
    });
    expect(onboarding.step).toBe('done');
  });
});
