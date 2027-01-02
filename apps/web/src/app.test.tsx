import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toCivilDate } from '@/lib/date';
import { downloadBlob, downloadText } from '@/lib/download';
import { openWebsite } from '@/lib/navigation';
import { drawProgress } from '@/lib/progress-image';
import { createQueryClient } from '@/lib/query-client';
import { setThemePreference } from '@/lib/theme';
import { routes } from '@/routes';

vi.mock('@/lib/download');
vi.mock('@/lib/navigation');
// jsdom has no canvas.
vi.mock('@/lib/progress-image');

// Before the imports: the client of Better Auth keeps the `fetch` that it finds.
const fetchMock = vi.hoisted(() => {
  const mock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', mock);
  return mock;
});

const settings = {
  openRegistration: false,
  openOidcRegistration: false,
  captcha: false,
};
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
const localMethods = { password: true, oidc: null, twoFactor: null };
const profile = {
  birthDate: null,
  alsaceMoselle: false,
  csgRate: 'standard',
};
const legalNotice = {
  publisherName: '',
  publisherAddress: '',
  publisherEmail: '',
  publisherPhone: '',
  publicationDirector: '',
  hostName: '',
  hostAddress: '',
  hostPhone: '',
  privacyContact: '',
  additionalText: '',
};
const success = () => Response.json({ status: true });
const date = '2026-12-23T10:00:00.000Z';
const ownSession = { id: 'a', token: 'token-a', userAgent: null, updatedAt: date };
const account = {
  id: '1',
  email: 'camille@example.org',
  role: 'admin',
  emailConfirmed: false,
};
const signedIn = {
  session: ownSession,
  user: { id: '1', email: account.email, role: 'admin', emailVerified: false },
};
const healthy = { status: 'ok', database: 'ok' };
const broken = { status: 'error', database: 'error' };

function renderApp(path = '/') {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
    </QueryClientProvider>,
  );
}

type Answer = () => Response | Promise<Response>;

/** Answers of the fake server, by method and path. */
let answers: Record<string, Answer>;

const refuse = (status: number, code: string) => () => Response.json({ code }, { status });

/** Better Auth gives whole addresses, and the application only paths. */
const addressOf = ([target]: Parameters<typeof fetch>) =>
  new URL(target instanceof Request ? target.url : target, window.location.origin);
const nameOf = (sent: Parameters<typeof fetch>) =>
  `${sent[1]?.method ?? 'GET'} ${addressOf(sent).pathname}`;

function sentBody(request: string): unknown {
  const call = fetchMock.mock.calls.find((sent) => nameOf(sent) === request);
  return JSON.parse(call?.[1]?.body as string);
}

/** Chooses an option in a list. */
async function choose(label: string, option: string) {
  await userEvent.click(await screen.findByRole('combobox', { name: label }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

/** Chooses one of the options that are all visible. */
async function pick(label: string, option: string) {
  const group = await screen.findByRole('radiogroup', { name: label });
  await userEvent.click(within(group).getByRole('radio', { name: option }));
}

/** Option that is chosen among those that are all visible. */
const picked = async (label: string) => {
  const group = await screen.findByRole('radiogroup', { name: label });
  return within(group)
    .queryAllByRole('radio', { checked: true })
    .map((radio) => radio.closest('label')?.textContent);
};

/** Name of the button that opens the menu of the account, after its address. */
const accountMenu = /Compte et apparence$/;

/** Link of the main navigation. */
async function navigationLink(name: string | RegExp) {
  const navigation = await screen.findByRole('navigation', { name: 'Navigation principale' });
  return within(navigation).getByRole('link', { name });
}

/** Chooses an action in the menu next to an item. */
async function act(menu: string | RegExp, name: string) {
  await userEvent.click(await screen.findByRole('button', { name: menu }));
  await userEvent.click(await screen.findByRole('menuitem', { name }));
}

/** The drawer slides out before the page below can be used again. */
const waitForDrawerToClose = () =>
  waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
  });

/** Answers the dialog that a deletion opens. */
const confirmDeletion = () =>
  userEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }),
  );

beforeEach(() => {
  answers = {
    'GET /api/auth/get-session': () => Response.json(signedIn),
    'GET /api/health': () => Response.json(healthy),
    'GET /api/auth/list-sessions': () => Response.json([ownSession]),
    'GET /api/account/sign-in-methods': () => Response.json(localMethods),
    'GET /api/legal-notice': () => Response.json(legalNotice),
    'GET /api/profile': () => Response.json(profile),
    // The assistant of the first use has tests of its own.
    'GET /api/onboarding': () =>
      Response.json({ onboarding: { step: 'done', situation: null, trade: null } }),
    'GET /api/contracts': () => Response.json([]),
    'GET /api/credited-periods': () => Response.json([]),
    'GET /api/employers': () => Response.json([]),
    'GET /api/entitlements': () => Response.json([]),
    'GET /api/sign-in-options': () => Response.json(signInOptions),
    'GET /api/admin/settings': () => Response.json(settings),
    'GET /api/admin/oidc': () => Response.json(null),
    'GET /api/admin/email': () => Response.json(null),
    'GET /api/admin/accounts': () => Response.json([]),
    'GET /api/admin/invitations': () => Response.json([]),
  };
  vi.mocked(downloadBlob).mockReset();
  vi.mocked(downloadText).mockReset();
  vi.mocked(drawProgress).mockReset();
  vi.mocked(openWebsite).mockReset();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockImplementation(async (path, init) => {
    const name = nameOf([path, init]);
    const answer = answers[name];
    if (!answer) throw new Error(`Unexpected request: ${name}`);
    return answer();
  });
});

describe('session', () => {
  it('asks to sign in, then opens the page asked for', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['POST /api/auth/sign-in/email'] = refuse(401, 'INVALID_EMAIL_OR_PASSWORD');
    renderApp('/reglages');
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'camille@example.org');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect((await screen.findByRole('alert')).textContent).toContain('incorrect');
    expect(sentBody('POST /api/auth/sign-in/email')).toEqual({
      email: 'camille@example.org',
      password: 'wrong',
    });

    answers['POST /api/auth/sign-in/email'] = () => Response.json(signedIn);
    answers['GET /api/auth/get-session'] = () => Response.json(signedIn);
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Réglages' })).toBeDefined();
  });

  it('creates the administrator on first launch', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['GET /api/sign-in-options'] = () =>
      Response.json({ ...signInOptions, setupRequired: true });
    answers['POST /api/auth/sign-up/email'] = () => {
      answers['GET /api/auth/get-session'] = () => Response.json(signedIn);
      return Response.json(signedIn, { status: 201 });
    };
    renderApp();
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'camille@example.org');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'a long password');
    const confirmation = screen.getByLabelText('Confirmer le mot de passe');
    await userEvent.type(confirmation, 'another password');
    await userEvent.click(screen.getByRole('button', { name: 'Créer le compte' }));
    expect(screen.getByRole('alert').textContent).toContain('différents');

    await userEvent.clear(confirmation);
    await userEvent.type(confirmation, 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Créer le compte' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeDefined();
    expect(sentBody('POST /api/auth/sign-up/email')).toEqual({
      name: '',
      email: 'camille@example.org',
      password: 'a long password',
    });
  });

  it('explains that there were too many attempts', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    // The library gives no code with this refusal.
    answers['POST /api/auth/sign-in/email'] = () =>
      Response.json({ message: 'Too many requests.' }, { status: 429 });
    renderApp();
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'camille@example.org');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Trop de tentatives');
  });

  it('returns to the sign-in form when the server ends the session', async () => {
    answers['GET /api/auth/list-sessions'] = refuse(401, 'UNAUTHORIZED');
    renderApp('/reglages');
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeDefined();
  });

  it('offers to retry when the server does not answer', async () => {
    answers['GET /api/auth/get-session'] = () => new Response('Bad gateway', { status: 502 });
    renderApp();
    const retry = await screen.findByRole('button', { name: 'Réessayer' });
    answers['GET /api/auth/get-session'] = () => Response.json(signedIn);
    await userEvent.click(retry);
    expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeDefined();
  });
});

describe('account', () => {
  it('changes the password', async () => {
    answers['POST /api/auth/change-password'] = success;
    renderApp('/reglages');
    const current = await screen.findByLabelText<HTMLInputElement>('Mot de passe actuel');
    await userEvent.type(current, 'a long password');
    await userEvent.type(screen.getByLabelText('Nouveau mot de passe'), 'a new password');
    await userEvent.type(screen.getByLabelText('Confirmer le mot de passe'), 'a new password');
    await userEvent.click(screen.getByRole('button', { name: 'Changer le mot de passe' }));
    expect(await screen.findByText('Mot de passe changé.')).toBeDefined();
    expect(current.value).toBe('');
    expect(sentBody('POST /api/auth/change-password')).toEqual({
      currentPassword: 'a long password',
      newPassword: 'a new password',
      revokeOtherSessions: true,
    });
  });

  describe('address', () => {
    const newEmail = 'dominique@example.org';
    const changed = {
      ...signedIn,
      user: { ...signedIn.user, email: newEmail, emailVerified: true },
    };
    const fill = async () => {
      await userEvent.click(await screen.findByRole('link', { name: 'Modifier l’adresse e-mail' }));
      await userEvent.type(await screen.findByLabelText('Nouvelle adresse e-mail'), newEmail);
    };

    it('changes at once without a mail server, or the refusal is explained', async () => {
      answers['POST /api/auth/change-email'] = refuse(400, 'INVALID_PASSWORD');
      renderApp('/reglages');
      await fill();
      await userEvent.type(screen.getByLabelText('Votre mot de passe'), 'a long password');
      await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
      expect((await screen.findByRole('alert')).textContent).toContain('mot de passe actuel');
      answers['POST /api/auth/change-email'] = () => {
        answers['GET /api/auth/get-session'] = () => Response.json(changed);
        return success();
      };
      await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
      await waitForDrawerToClose();
      expect(screen.getByText(newEmail, { selector: 'strong' })).toBeDefined();
      expect(sentBody('POST /api/auth/change-email')).toEqual({
        newEmail,
        password: 'a long password',
      });
    });

    it('waits for a link with a mail server, and needs no password if there is none', async () => {
      answers['GET /api/sign-in-options'] = () =>
        Response.json({ ...signInOptions, emailEnabled: true });
      answers['GET /api/account/sign-in-methods'] = () =>
        Response.json({ ...localMethods, password: false });
      answers['POST /api/auth/change-email'] = success;
      renderApp('/reglages');
      await fill();
      const drawer = within(screen.getByRole('dialog'));
      expect(drawer.queryByLabelText('Votre mot de passe')).toBeNull();
      await userEvent.click(drawer.getByRole('button', { name: 'Recevoir un lien' }));
      expect((await drawer.findByRole('status')).textContent).toContain(newEmail);
      expect(sentBody('POST /api/auth/change-email')).toEqual({ newEmail });
      await userEvent.click(drawer.getAllByRole('button', { name: 'Fermer' }).at(-1) as Element);
      await waitForDrawerToClose();
    });

    it('is replaced from the link', async () => {
      answers['GET /api/auth/verify-email'] = () => {
        answers['GET /api/auth/get-session'] = () => Response.json(changed);
        return success();
      };
      renderApp(`/confirmation#x.${btoa(JSON.stringify({ updateTo: newEmail }))}.x`);
      expect(await screen.findByText(newEmail)).toBeDefined();
      await userEvent.click(screen.getByRole('button', { name: 'Changer mon adresse' }));
      expect(await screen.findByText(/est confirmée/)).toBeDefined();
    });
  });

  it('signs out another device', async () => {
    const phone = { ...ownSession, id: 'b', token: 'token-b', userAgent: 'Firefox Android' };
    let sessions = [ownSession, phone];
    answers['GET /api/auth/list-sessions'] = () => Response.json(sessions);
    answers['POST /api/auth/revoke-session'] = () => {
      sessions = [ownSession];
      return success();
    };
    renderApp('/reglages');
    const name = 'Déconnecter Firefox sur Android';
    await userEvent.click(await screen.findByRole('button', { name }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name })).toBeNull();
    });
    expect(screen.getByText('Cet appareil')).toBeDefined();
    expect(sentBody('POST /api/auth/revoke-session')).toEqual({ token: 'token-b' });
  });

  it('explains why the password is not changed', async () => {
    answers['POST /api/auth/change-password'] = refuse(403, 'INVALID_PASSWORD');
    renderApp('/reglages');
    const current = await screen.findByLabelText<HTMLInputElement>('Mot de passe actuel');
    const confirmation = screen.getByLabelText('Confirmer le mot de passe');
    const submit = screen.getByRole('button', { name: 'Changer le mot de passe' });
    await userEvent.type(current, 'not my password');
    await userEvent.type(screen.getByLabelText('Nouveau mot de passe'), 'a new password');
    await userEvent.type(confirmation, 'another password');
    await userEvent.click(submit);
    expect(screen.getByRole('alert').textContent).toContain('différents');
    expect(fetchMock.mock.calls.some((sent) => nameOf(sent).includes('change-password'))).toBe(
      false,
    );

    await userEvent.clear(confirmation);
    await userEvent.type(confirmation, 'a new password');
    await userEvent.click(submit);
    expect(await screen.findByText('Le mot de passe actuel est incorrect.')).toBeDefined();
    expect(current.value).toBe('not my password');
    expect(screen.queryByText('Mot de passe changé.')).toBeNull();
  });

  it('signs out all the other devices', async () => {
    let sessions = [ownSession, { ...ownSession, id: 'b' }, { ...ownSession, id: 'c' }];
    answers['GET /api/auth/list-sessions'] = () => Response.json(sessions);
    answers['POST /api/auth/revoke-other-sessions'] = () => {
      sessions = [ownSession];
      return success();
    };
    renderApp('/reglages');
    const name = 'Déconnecter tous les autres';
    await userEvent.click(await screen.findByRole('button', { name }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name })).toBeNull();
    });
    expect(screen.getByText('Cet appareil')).toBeDefined();
    expect(screen.queryByRole('button', { name: /^Déconnecter/ })).toBeNull();
  });
});

describe('profile', () => {
  it('is filled in', async () => {
    const saved = {
      birthDate: '1985-04-12',
      alsaceMoselle: true,
      csgRate: 'reduced',
    };
    answers['PUT /api/profile'] = () => Response.json(saved);
    renderApp('/reglages');
    fireEvent.change(await screen.findByLabelText('Date de naissance (facultatif)'), {
      target: { value: saved.birthDate },
    });
    await userEvent.click(screen.getByRole('radio', { name: 'Taux réduit (3,8 %)' }));
    await userEvent.click(screen.getByRole('switch', { name: 'Régime local d’Alsace-Moselle' }));
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer le profil' }));
    expect(await screen.findByText('Profil enregistré.')).toBeDefined();
    expect(sentBody('PUT /api/profile')).toEqual(saved);
  });

  it('shows the saved values, and sends them back unchanged', async () => {
    const saved = { birthDate: null, alsaceMoselle: true, csgRate: 'exempt' };
    answers['GET /api/profile'] = () => Response.json(saved);
    answers['PUT /api/profile'] = refuse(400, 'INVALID_REQUEST');
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Enregistrer le profil' }));
    expect((await screen.findByRole('alert')).textContent).toContain('incorrectes');
    expect(sentBody('PUT /api/profile')).toEqual(saved);
  });
});

describe('employers', () => {
  const theatre = { id: 'a', name: 'Théâtre', siret: '73282932000074' };

  it('adds one, after checking its SIRET', async () => {
    let employers: object[] = [];
    answers['GET /api/employers'] = () => Response.json(employers);
    answers['POST /api/employers'] = () => {
      employers = [theatre];
      return Response.json(theatre, { status: 201 });
    };
    renderApp('/employeurs');
    await userEvent.click(await screen.findByRole('link', { name: 'Ajouter un employeur' }));
    expect(await screen.findByText('Aucun employeur pour le moment.')).toBeDefined();
    const name = screen.getByLabelText<HTMLInputElement>('Nom');
    const siret = screen.getByLabelText('SIRET (facultatif)');
    await userEvent.type(name, 'Théâtre');
    await userEvent.type(siret, '732 829 320 00075');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(screen.getByRole('alert').textContent).toContain('14 chiffres');

    await userEvent.type(siret, '{Backspace}4');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByText('SIRET 732 829 320 00074')).toBeDefined();
    await waitForDrawerToClose();
    expect(sentBody('POST /api/employers')).toEqual({ name: 'Théâtre', siret: theatre.siret });
  });

  it('changes one, unless its SIRET is already used', async () => {
    let employers = [theatre];
    answers['GET /api/employers'] = () => Response.json(employers);
    answers['PUT /api/employers/a'] = refuse(409, 'SIRET_ALREADY_USED');
    renderApp('/employeurs');
    await userEvent.click(await screen.findByRole('link', { name: 'Modifier Théâtre' }));
    const form = within(await screen.findByRole('form', { name: 'Modifier Théâtre' }));
    await userEvent.type(form.getByLabelText('Nom'), ' municipal');
    await userEvent.click(form.getByRole('button', { name: 'Enregistrer' }));
    expect((await form.findByRole('alert')).textContent).toContain('déjà ce numéro SIRET');

    const changed = { ...theatre, name: 'Théâtre municipal' };
    answers['PUT /api/employers/a'] = () => {
      employers = [changed];
      return Response.json(changed);
    };
    await userEvent.click(form.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByRole('link', { name: 'Modifier Théâtre municipal' })).toBeDefined();
    expect(sentBody('PUT /api/employers/a')).toEqual({
      name: 'Théâtre municipal',
      siret: theatre.siret,
    });
  });

  it('leaves one unchanged when the form is cancelled', async () => {
    answers['GET /api/employers'] = () => Response.json([theatre]);
    renderApp('/employeurs');
    await userEvent.click(await screen.findByRole('link', { name: 'Modifier Théâtre' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Annuler' }));
    await waitForDrawerToClose();
    const opener = screen.getByRole('link', { name: 'Modifier Théâtre' });
    await waitFor(() => {
      expect(document.activeElement).toBe(opener);
    });
    // The drawer also closes with the keyboard.
    await userEvent.click(opener);
    await screen.findByRole('dialog', { name: 'Modifier l’employeur' });
    await userEvent.keyboard('{Escape}');
    await waitForDrawerToClose();
  });

  it('counts the contracts of each one, and only deletes those without any', async () => {
    const festival = { id: 'b', name: 'Festival', siret: null };
    const contract = {
      employerId: 'a',
      label: '',
      annexe: '10',
      status: 'signed',
      startDate: '2026-06-01',
      endDate: '2026-06-01',
      createdAt: date,
      paidOn: null,
      entries: [
        {
          id: 'e1',
          date: '2026-06-01',
          basis: 'day',
          hours: null,
          rehearsal: false,
          grossCents: null,
        },
      ],
    };
    answers['GET /api/employers'] = () => Response.json([festival, theatre]);
    answers['GET /api/contracts'] = () =>
      Response.json(['c1', 'c2'].map((id) => ({ ...contract, id })));
    renderApp('/employeurs');
    expect(await screen.findByText('2 contrats')).toBeDefined();
    expect(screen.getByText('Aucun contrat')).toBeDefined();
    const due = screen.getByRole('link', { name: 'Reste à payer : À compléter, par Théâtre' });
    expect(due.getAttribute('href')).toBe('/contrats/paiements?employeur=a');
    const items = within(screen.getByRole('list', { name: 'Vos employeurs' }));
    expect(items.getAllByRole('listitem')[1]?.textContent).toContain('24 h · brut à compléter');
    const search = screen.getByRole('searchbox', { name: 'Rechercher un employeur' });
    await userEvent.type(search, '732 829');
    expect(items.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
      expect.stringMatching(/^Théâtre/),
    ]);
    await userEvent.type(search, 'x');
    expect(screen.getByText(/^Aucun employeur ne correspond/)).toBeDefined();
    await userEvent.clear(search);

    const removal = async (name: string) => {
      await userEvent.click(await screen.findByRole('link', { name: `Modifier ${name}` }));
      return screen.findByRole('button', { name: 'Supprimer l’employeur' });
    };
    expect(await removal('Théâtre')).toHaveProperty('disabled', true);
    expect(screen.getByText(/tant que 2 contrats l’utilisent/)).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    await waitForDrawerToClose();
    expect(await removal('Festival')).toHaveProperty('disabled', false);
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    await waitForDrawerToClose();

    await userEvent.click(screen.getByRole('link', { name: '2 contrats avec Théâtre' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Contrats' })).toBeDefined();
    expect(await screen.findByText('2 sur 2 contrats')).toBeDefined();
    expect(screen.getByRole('combobox', { name: 'Employeur' }).textContent).toBe('Théâtre');
  });

  it('deletes one once confirmed, unless a contract uses it', async () => {
    let employers = [theatre];
    answers['GET /api/employers'] = () => Response.json(employers);
    answers['DELETE /api/employers/a'] = refuse(409, 'EMPLOYER_IN_USE');
    renderApp('/employeurs/a');
    const start = async () =>
      userEvent.click(await screen.findByRole('button', { name: 'Supprimer l’employeur' }));
    await start();
    const dialog = screen.getByRole('alertdialog', { name: 'Supprimer l’employeur ?' });
    // The dialog gives the focus just after it opens.
    await waitFor(() => {
      expect(document.activeElement?.textContent).toBe('Annuler');
    });
    await confirmDeletion();
    expect((await within(dialog).findByRole('alert')).textContent).toContain('contrat utilise');
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Supprimer l’employeur');

    answers['DELETE /api/employers/a'] = () => {
      employers = [];
      return new Response(null, { status: 204 });
    };
    await start();
    expect(screen.queryByRole('alert')).toBeNull();
    await confirmDeletion();
    expect(await screen.findByText('Aucun employeur pour le moment.')).toBeDefined();
  });
});

describe('credited periods', () => {
  const training = {
    id: 'a',
    kind: 'training',
    startDate: '2026-09-01',
    endDate: '2026-09-05',
    hours: 32.5,
  };
  const setDate = (label: string, value: string) => {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  };

  it('are added, with hours only for a training', async () => {
    let periods: object[] = [];
    answers['GET /api/credited-periods'] = () => Response.json(periods);
    answers['POST /api/credited-periods'] = () => {
      periods = [training];
      return Response.json(training, { status: 201 });
    };
    renderApp('/contrats');
    await userEvent.click(await navigationLink('Droits et absences'));
    expect(await screen.findByText('Aucune période pour le moment.')).toBeDefined();
    await userEvent.click(screen.getByRole('link', { name: 'Ajouter une période' }));
    await choose('Nature', 'Maternité');
    expect(screen.getByText(/5 h par jour/)).toBeDefined();
    expect(screen.queryByLabelText('Heures')).toBeNull();
    await choose('Nature', 'Formation');
    expect(screen.getByText(/deux tiers des heures exigées, soit 338 h sur 507/)).toBeDefined();
    setDate('Premier jour', '2026-09-01');
    setDate('Dernier jour', '2026-09-05');
    await userEvent.type(screen.getByLabelText('Heures'), '500');
    const add = () => userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    await add();
    expect(screen.getByRole('alert').textContent).toContain('nombre d’heures');
    await userEvent.clear(screen.getByLabelText('Heures'));
    await userEvent.type(screen.getByLabelText('Heures'), '32,5');
    await add();

    const list = await screen.findByRole('list', { name: 'Absences et formations' });
    expect(list.textContent).toContain('32,5 h');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(sentBody('POST /api/credited-periods')).toEqual({
      kind: 'training',
      startDate: '2026-09-01',
      endDate: '2026-09-05',
      hours: 32.5,
    });
  });

  it('are changed, and lose the hours of a training', async () => {
    answers['GET /api/credited-periods'] = () => Response.json([training]);
    answers['PUT /api/credited-periods/a'] = () => Response.json(training);
    renderApp('/contrats/droits');
    await userEvent.click(await screen.findByRole('link', { name: /^Modifier : Formation/ }));
    const form = within(await screen.findByRole('form', { name: 'Modifier la période' }));
    expect(form.getByLabelText<HTMLInputElement>('Heures').value).toBe('32,5');
    await choose('Nature', 'Adoption');
    await userEvent.click(form.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByRole('link', { name: /^Modifier : Formation/ })).toBeDefined();
    expect(sentBody('PUT /api/credited-periods/a')).toEqual({
      kind: 'adoption',
      startDate: '2026-09-01',
      endDate: '2026-09-05',
      hours: null,
    });
  });

  it('are deleted once confirmed', async () => {
    let periods = [training];
    answers['GET /api/credited-periods'] = () => Response.json(periods);
    answers['DELETE /api/credited-periods/a'] = () => {
      periods = [];
      return new Response(null, { status: 204 });
    };
    renderApp('/contrats/droits');
    await userEvent.click(await screen.findByRole('link', { name: /^Modifier : Formation/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer la période' }));
    await confirmDeletion();
    expect(await screen.findByText('Aucune période pour le moment.')).toBeDefined();
  });
});

describe('entitlements', () => {
  const entitlement = {
    id: 'a',
    annexe: '10',
    contractEndDate: '2025-03-15',
    anniversaryDate: '2026-03-15',
    dailyAllowanceCents: 5243,
    paidLeaveWaitingDays: 18,
    salaryWaitingDays: 0,
    remainingDays: null,
    remainingOn: null,
  };
  const { id, ...values } = entitlement;
  const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
  const setDate = (label: string, value: string) => {
    fireEvent.change(field(label), { target: { value } });
  };

  it('are added, with an anniversary a year after the end of the contract', async () => {
    let entitlements: object[] = [];
    answers['GET /api/entitlements'] = () => Response.json(entitlements);
    answers['POST /api/entitlements'] = () => {
      entitlements = [entitlement];
      return Response.json(entitlement, { status: 201 });
    };
    renderApp('/contrats');
    await userEvent.click(await navigationLink('Droits et absences'));
    expect(await screen.findByText('Aucun droit précédent.')).toBeDefined();
    expect(screen.getByText(/Rien à saisir pour une première demande/)).toBeDefined();
    const rule = /par exemple 549 h sur 395 jours/;
    expect(screen.queryByText(rule)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'S’il manque des heures' }));
    expect(screen.getByText(rule)).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'La clause de rattrapage' }));
    expect(screen.getByText(/de 338 à 506\sh/)).toBeDefined();
    await userEvent.click(screen.getByRole('link', { name: 'Ajouter un droit' }));
    await choose('Type de droit', 'Annexe 10 (artistes)');
    setDate('Fin de contrat retenue', '2025-03-10');
    expect(screen.getByText('Date anniversaire : 10 mars 2026')).toBeDefined();
    expect(screen.queryByLabelText('Date anniversaire')).toBeNull();
    // It follows the correction of the other date.
    setDate('Fin de contrat retenue', '2025-03-15');
    expect(screen.getByText('Date anniversaire : 15 mars 2026')).toBeDefined();
    const allowance = field('Allocation journalière brute, en euros (facultatif)');
    await userEvent.type(allowance, 'beaucoup');
    const add = () => userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    await add();
    expect(screen.getByRole('alert').textContent).toContain('allocation journalière');
    await userEvent.clear(allowance);
    await userEvent.type(allowance, '52,43');
    const paidLeave = field('Franchise congés payés, en jours (facultatif)');
    await userEvent.type(paidLeave, '31');
    await add();
    expect(screen.getByRole('alert').textContent).toContain('30 au plus');
    await userEvent.clear(paidLeave);
    await userEvent.type(paidLeave, '18');
    await userEvent.type(field('Franchise salaires, en jours (facultatif)'), '0');
    await add();

    // Over when the test runs, or not: either way, it is shown.
    expect(await screen.findByText(/52,43\s€/)).toBeDefined();
    expect(sentBody('POST /api/entitlements')).toEqual(values);
  });

  it('keep the anniversary that was typed, and explain a refusal', async () => {
    answers['POST /api/entitlements'] = refuse(409, 'ENTITLEMENT_ALREADY_EXISTS');
    renderApp('/contrats/droits/nouveau');
    await choose('Type de droit', 'Annexe 8 (techniciens)');
    setDate('Fin de contrat retenue', '2025-03-10');
    await userEvent.click(screen.getByRole('button', { name: 'Modifier la date anniversaire' }));
    expect(field('Date anniversaire').value).toBe('10/03/2026');
    setDate('Date anniversaire', '2026-08-01');
    setDate('Fin de contrat retenue', '2025-03-15');
    expect(field('Date anniversaire').value).toBe('01/08/2026');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect((await screen.findByRole('alert')).textContent).toContain('déjà saisi un droit');
    expect(sentBody('POST /api/entitlements')).toEqual({
      annexe: '8',
      contractEndDate: '2025-03-15',
      anniversaryDate: '2026-08-01',
      dailyAllowanceCents: null,
      paidLeaveWaitingDays: null,
      salaryWaitingDays: null,
      remainingDays: null,
      remainingOn: null,
    });
  });

  it('show the current one, and are changed', async () => {
    const running = { ...entitlement, id: 'b', contractEndDate: '2026-01-10' };
    const current = { ...running, anniversaryDate: '2099-01-10' };
    answers['GET /api/entitlements'] = () => Response.json([current, entitlement]);
    answers[`PUT /api/entitlements/${id}`] = () => Response.json(entitlement);
    renderApp('/contrats/droits');
    const panel = within(await screen.findByRole('region', { name: 'Droit en cours' }));
    expect(panel.getByRole('heading', { name: 'Jusqu’au 10 janvier 2099' })).toBeDefined();
    expect(await panel.findByText(/examen le 11 janv. 2099/)).toBeDefined();
    expect(
      panel.getByText('Franchise congés payés : 18 jours, à raison de 2 par mois.'),
    ).toBeDefined();
    expect(panel.getByText('Franchise salaires : aucune.')).toBeDefined();
    const items = within(screen.getByRole('list', { name: 'Droits précédents' }));
    expect(items.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
      expect.stringMatching(/^15 mars 2025\s–\s15 mars 2026Annexe 10, 52,43\s€ brut par jour$/),
    ]);
    expect(screen.getByText(/^2 droits ouverts en dix ans, sur les 5/)).toBeDefined();
    await userEvent.click(screen.getByRole('link', { name: /^Modifier : .* 15 mars 2025$/ }));
    const form = within(await screen.findByRole('form', { name: 'Modifier le droit' }));
    // It is only a field when it differs from the usual one.
    expect(form.queryByLabelText('Date anniversaire')).toBeNull();
    await userEvent.clear(form.getByLabelText(/^Allocation/));
    await userEvent.clear(form.getByLabelText(/^Franchise congés/));
    await userEvent.click(form.getByRole('button', { name: 'Enregistrer' }));
    await waitForDrawerToClose();
    expect(sentBody(`PUT /api/entitlements/${id}`)).toEqual({
      ...values,
      dailyAllowanceCents: null,
      paidLeaveWaitingDays: null,
    });
    await userEvent.click(screen.getByRole('link', { name: 'Modifier ce droit' }));
    await screen.findByRole('dialog');
    expect(field('Date anniversaire').value).toBe('10/01/2099');
  });

  it('are deleted once confirmed', async () => {
    let entitlements = [entitlement];
    answers['GET /api/entitlements'] = () => Response.json(entitlements);
    answers[`DELETE /api/entitlements/${id}`] = () => {
      entitlements = [];
      return new Response(null, { status: 204 });
    };
    renderApp('/contrats/droits');
    await userEvent.click(
      // Its dates decide where it is shown.
      await screen.findByRole('link', { name: /^Modifier (ce droit|: Annexe 10)/ }),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer le droit' }));
    await confirmDeletion();
    expect(await screen.findByText(/Rien à saisir pour une première demande/)).toBeDefined();
  });

  it('tell when the examination waits for a contract, and which periods are used', async () => {
    const current = { ...entitlement, anniversaryDate: '2099-01-10' };
    const contract = {
      id: 'c',
      employerId: 'a',
      annexe: '10',
      startDate: '2099-01-08',
      endDate: '2099-01-12',
      status: 'signed',
      grossCents: null,
      paidOn: null,
      createdAt: date,
      label: '',
      entries: [],
    };
    const period = { id: 'p', kind: 'maternity', hours: null, startDate: '2025-03-01' };
    answers['GET /api/entitlements'] = () => Response.json([current]);
    answers['GET /api/contracts'] = () => Response.json([contract]);
    let endDate = '2025-03-16';
    answers['GET /api/credited-periods'] = () => Response.json([{ ...period, endDate }]);
    renderApp('/contrats/droits');
    expect(await screen.findByText(/examen le 13 janv. 2099/)).toBeDefined();
    expect(
      screen.getByText(/attend le premier jour sans contrat d’annexe 8 ou 10\.$/),
    ).toBeDefined();
    const note = /terminées au plus tard le 15 mars 2025/;
    expect(screen.queryByText(note)).toBeNull();
    cleanup();
    endDate = '2025-03-15';
    renderApp('/contrats/droits');
    expect(await screen.findByText(note)).toBeDefined();
  });
});

describe('contracts', () => {
  const theatre = { id: 'a', name: 'Théâtre', siret: null };
  const cachet = {
    id: 'e1',
    date: '2026-06-01',
    basis: 'day',
    hours: null,
    rehearsal: false,
    grossCents: 15_050,
  };
  const contract = {
    id: 'c1',
    employerId: 'a',
    label: 'L’Avare',
    annexe: '10',
    status: 'signed',
    startDate: '2026-06-01',
    endDate: '2026-06-02',
    createdAt: date,
    paidOn: null,
    entries: [
      { ...cachet },
      { ...cachet, id: 'e2', date: '2026-06-02', basis: 'hours', hours: 7.5 },
    ],
  };
  const setDate = (label: string, value: string, index = 0) => {
    const field = screen.getAllByLabelText(label)[index];
    if (field) fireEvent.change(field, { target: { value } });
  };
  const save = () =>
    userEvent.click(screen.getByRole('button', { name: 'Enregistrer le contrat' }));

  beforeEach(() => {
    answers['GET /api/employers'] = () => Response.json([theatre]);
  });

  it('adds an employer without losing what is typed, then chooses it', async () => {
    let employers: object[] = [];
    answers['GET /api/employers'] = () => Response.json(employers);
    answers['POST /api/employers'] = () => {
      employers = [theatre];
      return Response.json(theatre, { status: 201 });
    };
    renderApp('/contrats/nouveau');
    await userEvent.type(await screen.findByLabelText('Libellé (facultatif)'), 'L’Avare');
    await userEvent.click(screen.getByRole('link', { name: 'Ajouter un employeur' }));
    const drawer = within(await screen.findByRole('dialog', { name: 'Ajouter un employeur' }));
    await userEvent.type(drawer.getByLabelText('Nom'), 'Théâtre');
    await userEvent.click(drawer.getByRole('button', { name: 'Ajouter' }));
    await waitForDrawerToClose();
    expect(await picked('Employeur')).toEqual(['Théâtre']);
    expect(screen.getByLabelText<HTMLInputElement>('Libellé (facultatif)').value).toBe('L’Avare');
    expect(fetchMock.mock.calls.map(nameOf)).not.toContain('POST /api/contracts');
  });

  it('separates what is over from the rest, then the years', async () => {
    const lasting = (id: string, startDate: string, endDate: string) => ({
      ...contract,
      id,
      startDate,
      endDate,
    });
    answers['GET /api/contracts'] = () =>
      Response.json([
        lasting('c4', '2099-01-04', '2099-01-05'),
        lasting('c3', '2025-06-01', '2025-06-02'),
        lasting('c2', '2024-12-30', '2025-01-02'),
        lasting('c1', '2024-06-01', '2024-06-02'),
      ]);
    renderApp('/contrats');
    const list = within(await screen.findByLabelText('Vos contrats'));
    // A single year is already in the dates of the contracts.
    const upcoming = within(list.getByRole('region', { name: 'En cours ou à venir' }));
    expect(upcoming.getAllByRole('listitem')).toHaveLength(1);
    expect(upcoming.queryByRole('heading', { level: 3 })).toBeNull();
    const past = within(list.getByRole('region', { name: 'Passés' }));
    expect(past.getByText(/^3 contrats/).textContent.replace(/\s/g, ' ')).toBe(
      '3 contrats · 3 cachets · 22,5 h · 903,00 € brut',
    );
    const years = past.getAllByRole('heading', { level: 3 }).map((year) => year.textContent);
    expect(years).toEqual(['2025', '2024']);
    const countOf = (name: string) =>
      within(past.getByRole('list', { name })).getAllByRole('listitem').length;
    expect(years.map(countOf)).toEqual([1, 2]);
  });

  /** Chooses days of the month that the calendar shows, or removes them. */
  const toggleDays = async (...days: RegExp[]) => {
    const calendar = within(await screen.findByRole('group', { name: 'Jours travaillés' }));
    for (const day of days) await userEvent.click(calendar.getByRole('button', { name: day }));
  };
  const fieldValue = (label: string) => screen.getByLabelText<HTMLInputElement>(label).value;
  const sentEntries = (request: string) => (sentBody(request) as { entries: object[] }).entries;

  it('adds one, whose bounds follow its days', async () => {
    let contracts: object[] = [];
    answers['GET /api/contracts'] = () => Response.json(contracts);
    answers['POST /api/contracts'] = () => {
      contracts = [contract];
      return Response.json(contract, { status: 201 });
    };
    renderApp('/contrats');
    expect(await screen.findByText('Aucun contrat pour le moment.')).toBeDefined();
    await userEvent.click(screen.getByRole('link', { name: 'Ajouter un contrat' }));
    await pick('Employeur', 'Théâtre');
    await userEvent.type(screen.getByLabelText('Libellé (facultatif)'), 'L’Avare');
    // The calendar goes to the month of the start.
    setDate('Début du contrat', '2026-06-05');
    await toggleDays(/ 20 juin 2026/, / 1 juin 2026/, / 12 juin 2026/, / 20 juin 2026/);
    expect(fieldValue('Début du contrat')).toBe('01/06/2026');
    expect(fieldValue('Fin du contrat')).toBe('12/06/2026');
    await userEvent.type(screen.getByLabelText('Brut en euros (facultatif)'), '150,50');
    const summary = screen.getByRole('region', { name: 'Résumé du contrat' });
    expect(summary.textContent.replace(/\s/g, ' ')).toContain('2 cachets, soit 24 h');
    expect(summary.textContent.replace(/\s/g, ' ')).toContain('301,00 €');
    await save();

    const list = await screen.findByLabelText('Vos contrats');
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    const entry = { basis: 'day', hours: null, rehearsal: false, grossCents: 15_050 };
    expect(sentBody('POST /api/contracts')).toEqual({
      employerId: 'a',
      label: 'L’Avare',
      annexe: '10',
      status: 'signed',
      startDate: '2026-06-01',
      endDate: '2026-06-12',
      entries: [
        { ...entry, date: '2026-06-01' },
        { ...entry, date: '2026-06-12' },
      ],
    });
  });

  it('suggests the annexe of the last one entered, not of the latest dates', async () => {
    const latest = { ...contract, id: 'c2', startDate: '2026-09-01', endDate: '2026-09-01' };
    const lastEntered = { ...contract, annexe: '8', createdAt: '2026-12-24T10:00:00.000Z' };
    answers['GET /api/contracts'] = () => Response.json([latest, lastEntered]);
    renderApp('/contrats/nouveau');
    expect(await picked('Annexe')).toEqual(['Annexe 8 (techniciens)']);
    // Only annexe 10 has cachets paid by the day.
    expect(screen.queryByRole('radiogroup', { name: 'Déclaration' })).toBeNull();
    expect(screen.getByLabelText('Heures')).toBeDefined();
  });

  it('shows the most used employers first, then the others', async () => {
    const names = Array.from({ length: 17 }, (_, index) => `Compagnie ${String(index + 1)}`);
    answers['GET /api/employers'] = () =>
      Response.json(names.map((name) => ({ id: name, name, siret: null })));
    const uses = ['Compagnie 9', 'Compagnie 17', 'Compagnie 17'];
    answers['GET /api/contracts'] = () =>
      Response.json(
        uses.map((employerId, index) => ({ ...contract, id: `c${String(index)}`, employerId })),
      );
    renderApp('/contrats/nouveau');
    const group = await screen.findByRole('radiogroup', { name: 'Employeur' });
    const shown = () => [...group.querySelectorAll('label')].map((label) => label.textContent);
    const first = ['Compagnie 17', 'Compagnie 9', 'Compagnie 1', 'Compagnie 2', 'Compagnie 3'];
    expect(shown()).toEqual(first);
    await userEvent.click(screen.getByRole('button', { name: 'Afficher les 10 suivants' }));
    expect(shown()).toHaveLength(15);
    await userEvent.click(screen.getByRole('button', { name: 'Afficher les 2 autres' }));
    expect(shown()).toHaveLength(17);
    expect(screen.queryByRole('button', { name: /^Afficher/ })).toBeNull();
  });

  it('changes one, and names the date that is wrong', async () => {
    answers['GET /api/contracts'] = () => Response.json([contract]);
    answers['PUT /api/contracts/c1'] = () => Response.json(contract);
    renderApp('/contrats');
    await userEvent.click(await screen.findByRole('link', { name: /Modifier Théâtre/ }));
    // The date that differs from the others is already set apart.
    const apart = within(await screen.findByRole('group', { name: '2 juin 2026' }));
    const hours = apart.getByLabelText('Heures');
    await userEvent.clear(hours);
    await userEvent.type(hours, '7h30');
    await save();
    expect(screen.getByRole('alert').textContent).toContain('2 juin 2026 : Le nombre d’heures');

    await userEvent.clear(hours);
    await userEvent.type(hours, '7,25');
    await toggleDays(/ 1 juin 2026/, / 9 juin 2026/);
    await save();
    expect(await screen.findByRole('heading', { level: 1, name: 'Contrats' })).toBeDefined();
    expect(sentBody('PUT /api/contracts/c1')).toMatchObject({
      status: 'signed',
      startDate: '2026-06-02',
      endDate: '2026-06-09',
      entries: [
        { id: 'e2', hours: 7.25 },
        { date: '2026-06-09', basis: 'day', grossCents: 15_050 },
      ],
    });
    expect(sentEntries('PUT /api/contracts/c1')[1]).not.toHaveProperty('id');
  });

  it('asks for the hours when it is not a cachet', async () => {
    answers['POST /api/contracts'] = () => Response.json(contract, { status: 201 });
    renderApp('/contrats/nouveau');
    await pick('Employeur', 'Théâtre');
    await toggleDays(/ 12 /);
    expect(screen.queryByLabelText('Heures')).toBeNull();
    await pick('Déclaration', 'Nombre d’heures');
    const hours = screen.getByLabelText<HTMLInputElement>('Heures');
    expect(hours.required).toBe(true);
    await userEvent.type(hours, '4');
    await save();
    expect(await screen.findByRole('heading', { level: 1, name: 'Contrats' })).toBeDefined();
    expect(sentBody('POST /api/contracts')).toMatchObject({
      entries: [{ basis: 'hours', hours: 4 }],
    });
  });

  it('cannot be saved without an employer, nor without a day', async () => {
    renderApp('/contrats/nouveau');
    expect(await picked('Employeur')).toEqual([]);
    setDate('Début du contrat', '2026-06-01');
    setDate('Fin du contrat', '2026-06-01');
    await save();
    expect(screen.getByRole('alert').textContent).toBe('Choisissez un employeur.');
    await pick('Employeur', 'Théâtre');
    await save();
    expect(screen.getByRole('alert').textContent).toBe('Choisissez au moins un jour travaillé.');
    expect(fetchMock.mock.calls.map(nameOf)).not.toContain('POST /api/contracts');
  });

  it('refuses bounds that leave a day out', async () => {
    answers['GET /api/contracts'] = () => Response.json([contract]);
    renderApp('/contrats/c1');
    const end = await screen.findByLabelText('Fin du contrat');
    setDate('Fin du contrat', '2026-06-01');
    expect(screen.getByRole('alert').textContent).toBe('La date doit être le 02/06/2026 ou après.');
    expect(end.getAttribute('aria-invalid')).toBe('true');
    setDate('Fin du contrat', '2026-06-30');
    expect(screen.queryByRole('alert')).toBeNull();
    // A longer contract keeps its end.
    await toggleDays(/ 12 juin 2026/);
    expect(fieldValue('Fin du contrat')).toBe('30/06/2026');
  });

  it('sets a date apart, then adds another one on the same day', async () => {
    answers['GET /api/contracts'] = () => Response.json([contract]);
    answers['PUT /api/contracts/c1'] = () => Response.json(contract);
    renderApp('/contrats/c1');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Régler à part : 1 juin 2026' }),
    );
    const apart = within(screen.getByRole('group', { name: '1 juin 2026' }));
    const gross = apart.getByLabelText('Brut en euros (facultatif)');
    await userEvent.clear(gross);
    await userEvent.type(gross, '200');
    await act('Actions sur la date : 2 juin 2026', 'Dupliquer sur le même jour');
    await save();

    expect(await screen.findByRole('heading', { level: 1, name: 'Contrats' })).toBeDefined();
    const { id, ...hours } = {
      ...cachet,
      id: 'e2',
      date: '2026-06-02',
      basis: 'hours',
      hours: 7.5,
    };
    // The copy is a new entry.
    expect(sentEntries('PUT /api/contracts/c1')).toEqual([
      { ...cachet, grossCents: 20_000 },
      { id, ...hours },
      hours,
    ]);
  });

  it('tells what it brings to the next rights', async () => {
    renderApp('/contrats/nouveau');
    const summary = await screen.findByRole('region', { name: 'Résumé du contrat' });
    const text = () => summary.textContent.replace(/\s/g, ' ');
    await waitFor(() => {
      expect(text()).toContain('0 h sur 507');
    });
    await toggleDays(/ 12 /);
    expect(text()).toContain('12 h sur 507');
    expect(text()).toContain('Il manquera encore 495 h.');
    await pick('Annexe', 'Régime général');
    expect(text()).toContain('Le régime général ne compte pas');
    expect(text()).toContain('0 h sur 507');
  });

  it('deletes one, once confirmed', async () => {
    let contracts = [contract];
    answers['GET /api/contracts'] = () => Response.json(contracts);
    answers['DELETE /api/contracts/c1'] = () => {
      contracts = [];
      return new Response(null, { status: 204 });
    };
    renderApp('/contrats/c1');
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer le contrat' }));
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer le contrat' }));
    await confirmDeletion();
    expect(await screen.findByText('Aucun contrat pour le moment.')).toBeDefined();
  });

  describe('filter', () => {
    const planned = {
      ...contract,
      id: 'c2',
      employerId: 'b',
      label: '',
      annexe: '8',
      status: 'pending',
    };
    const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);

    beforeEach(() => {
      const festival = { id: 'b', name: 'Festival', siret: null };
      answers['GET /api/employers'] = () => Response.json([festival, theatre]);
      answers['GET /api/contracts'] = () => Response.json([planned, contract]);
      answers['PUT /api/contracts/c1'] = () => Response.json(contract);
    });

    it('applies the criteria, then clears them', async () => {
      renderApp('/contrats');
      const list = await screen.findByLabelText('Vos contrats');
      expect(within(list).getAllByRole('listitem')).toHaveLength(2);
      expect(screen.queryByText('Effacer les filtres')).toBeNull();

      await choose('Statut', 'En attente de signature');
      expect(await screen.findByText('1 sur 2 contrats')).toBeDefined();
      expect(within(screen.getByLabelText('Vos contrats')).getByText('Festival')).toBeDefined();

      setDate('Jusqu’au', '2026-05-31');
      expect(await screen.findByText('Aucun contrat ne correspond à ces filtres.')).toBeDefined();
      expect(screen.queryByLabelText('Vos contrats')).toBeNull();

      await userEvent.click(screen.getByRole('link', { name: 'Effacer les filtres' }));
      expect(await screen.findByLabelText('Vos contrats')).toBeDefined();
      expect(field('Statut').textContent).toBe('Tous');
      expect(field('Jusqu’au').value).toBe('');
    });

    it('searches the labels and the employers', async () => {
      renderApp('/contrats');
      const search = await screen.findByRole('searchbox', { name: 'Employeur ou libellé' });
      await userEvent.type(search, 'avar');
      expect(await screen.findByText('1 sur 2 contrats')).toBeDefined();
      expect(within(screen.getByLabelText('Vos contrats')).getByText('L’Avare')).toBeDefined();
      await userEvent.clear(search);
      await waitFor(() => {
        expect(screen.queryByText('1 sur 2 contrats')).toBeNull();
      });
      await userEvent.type(search, 'festi');
      expect(await screen.findByText('1 sur 2 contrats')).toBeDefined();
      expect(within(screen.getByLabelText('Vos contrats')).getByText('Festival')).toBeDefined();
    });

    it('unfolds the other criteria when one of them applies, and leaves them so', async () => {
      renderApp('/contrats?au=2026-06-30');
      const more = await screen.findByRole('button', { name: 'Plus de filtres' });
      expect(more.getAttribute('aria-expanded')).toBe('true');
      await userEvent.clear(field('Jusqu’au'));
      await waitFor(() => {
        expect(screen.queryByText('Effacer les filtres')).toBeNull();
      });
      expect(more.getAttribute('aria-expanded')).toBe('true');
      await userEvent.click(more);
      expect(screen.queryByRole('combobox', { name: 'Employeur' })).toBeNull();
    });

    it('keeps what remains to be paid', async () => {
      renderApp('/contrats');
      await choose('Paiement', 'À payer');
      // The other one is not signed: nothing is due yet.
      expect(await screen.findByText('1 sur 2 contrats')).toBeDefined();
      expect(within(screen.getByLabelText('Vos contrats')).getByText('L’Avare')).toBeDefined();
    });

    it('applies a date chosen in the calendar', async () => {
      renderApp('/contrats?du=2026-06-02');
      await userEvent.click(
        await screen.findByRole('button', { name: 'Ouvrir le calendrier : À partir du' }),
      );
      await choose("Choisir l'année", '2027');
      await choose('Choisir le mois', 'août');
      await userEvent.click(screen.getByRole('button', { name: / 3 août 2027/ }));
      expect(await screen.findByText('Aucun contrat ne correspond à ces filtres.')).toBeDefined();
      expect(field('À partir du').value).toBe('03/08/2027');
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('waits for a whole date', async () => {
      renderApp('/contrats?du=2026-06-02');
      const from = await screen.findByLabelText<HTMLInputElement>('À partir du');
      await userEvent.clear(from);
      await userEvent.type(from, '0306202');
      expect(from.value).toBe('03/06/202');
      expect(from.validationMessage).toContain('jj/mm/aaaa');
      expect(screen.getByLabelText('Vos contrats')).toBeDefined();
      await userEvent.type(from, '6');
      expect(await screen.findByText('Aucun contrat ne correspond à ces filtres.')).toBeDefined();
      expect(from.validationMessage).toBe('');
    });

    it('is still there after a change', async () => {
      renderApp('/contrats?employeur=a&du=2026-06-02');
      await userEvent.click(await screen.findByRole('link', { name: /Modifier Théâtre/ }));
      await screen.findByLabelText('Début du contrat');
      await save();
      expect(await screen.findByText('1 sur 2 contrats')).toBeDefined();
      expect(field('Employeur').textContent).toBe('Théâtre');
      expect(field('À partir du').value).toBe('02/06/2026');
    });
  });

  describe('payments', () => {
    const [first] = contract.entries;
    const paid = { ...contract, id: 'c6', paidOn: '2026-07-05' };
    const festival = { id: 'b', name: 'Festival', siret: null };
    const other = {
      ...contract,
      id: 'c2',
      employerId: 'b',
      label: '',
      entries: [{ ...first, id: 'e4', grossCents: null }],
    };
    const upcoming = {
      ...contract,
      id: 'c3',
      annexe: '8',
      endDate: '2099-12-31',
      entries: [{ ...first, id: 'e3', date: '2099-12-31' }],
    };
    const boxes = (name: string) =>
      within(within(screen.getByRole('region', { name })).getByRole('list')).getAllByRole(
        'checkbox',
      );
    const all = (name: string) =>
      screen.findByRole<HTMLInputElement>('checkbox', { name: `Tous les contrats : ${name}` });
    const tab = (name: RegExp) => screen.getByRole('button', { name });
    const textOf = (element: HTMLElement) => element.textContent.replace(/\s/g, ' ');

    beforeEach(() => {
      const own = { ...contract, entries: [first] };
      answers['GET /api/employers'] = () => Response.json([festival, theatre]);
      answers['GET /api/contracts'] = () => Response.json([upcoming, own, other]);
      answers['PUT /api/payments'] = () => new Response(null, { status: 204 });
    });

    it('are shown on each contract, with a status that follows its end', async () => {
      const allPaid = { ...contract, id: 'c4', status: 'pending', paidOn: '2026-07-05' };
      const unsigned = { ...other, id: 'c5', status: 'pending' };
      answers['GET /api/contracts'] = () => Response.json([upcoming, other, allPaid, unsigned]);
      renderApp('/contrats');
      const list = await screen.findByLabelText('Vos contrats');
      const items = within(list).getAllByRole('listitem');
      const badges = items.map((item) => [
        item.querySelector('[data-payment]')?.getAttribute('data-payment'),
        /Signé|Terminé|En attente de signature/.exec(item.textContent)?.[0],
      ]);
      expect(badges).toEqual([
        [undefined, 'Signé'],
        ['late', undefined],
        ['paid', 'En attente de signature'],
        [undefined, 'En attente de signature'],
      ]);
    });

    it('tell which contracts are not signed', async () => {
      const unsigned = { ...other, status: 'pending' };
      const own = { ...contract, entries: [first] };
      answers['GET /api/contracts'] = () => Response.json([own, unsigned]);
      renderApp('/contrats/paiements');
      const tagged = await screen.findByRole('region', { name: 'Festival' });
      expect(within(tagged).getByText('En attente de signature')).toBeDefined();
      expect(screen.getAllByText('En attente de signature')).toHaveLength(1);
    });

    it('can be recorded before the end of the contract', async () => {
      renderApp('/contrats/paiements?paiement=a-venir');
      await userEvent.click(await screen.findByRole('checkbox', { name: /31 déc\. 2099/ }));
      await userEvent.click(screen.getByRole('button', { name: 'Marquer comme payés' }));
      expect(await screen.findByText(/1 contrat marqué payé/)).toBeDefined();
      expect(sentBody('PUT /api/payments')).toMatchObject({ contractIds: ['c3'] });
    });

    it('show what each employer has to pay', async () => {
      renderApp('/contrats');
      await userEvent.click(await screen.findByRole('link', { name: /^Paiements/ }));
      const due = await screen.findByRole('region', { name: 'Reste à payer' });
      expect(textOf(due)).toContain(
        '150,50 €brut, pour 2 contrats passés, dont 1 au brut à compléter',
      );
      expect(textOf(screen.getByRole('region', { name: 'Théâtre' }))).toContain(
        '150,50 € 1 contrat',
      );
      expect(textOf(screen.getByRole('region', { name: 'Festival' }))).toContain(
        '1 contrat brut à compléter',
      );
      expect(tab(/^À payer/).textContent).toBe('À payer 2');
      expect(tab(/^À venir/).textContent).toBe('À venir 1');
      expect(tab(/^Payés/).textContent).toBe('Payés 0');
    });

    it('are recorded for several contracts at once', async () => {
      renderApp('/contrats/paiements');
      const button = await screen.findByRole('button', { name: 'Marquer comme payés' });
      expect(button).toHaveProperty('disabled', true);
      await userEvent.click(await all('Théâtre'));
      await userEvent.click(await all('Festival'));
      const selection = within(screen.getByRole('region', { name: 'Sélection' }));
      expect(selection.getByRole('status').textContent).toBe('2 contrats');
      expect(selection.getByText('dont 1 au brut à compléter')).toBeDefined();
      expect(screen.getByLabelText<HTMLInputElement>('Payés le').value).toBe(
        toCivilDate(new Date()).split('-').reverse().join('/'),
      );
      setDate('Payés le', '2026-07-05');
      await userEvent.click(button);
      expect(await screen.findByText('2 contrats marqués payés le 05/07/2026.')).toBeDefined();
      expect(sentBody('PUT /api/payments')).toEqual({
        contractIds: ['c2', 'c1'],
        paidOn: '2026-07-05',
      });
    });

    it('are filtered, then cancelled', async () => {
      const own = { ...contract, entries: [first] };
      answers['GET /api/contracts'] = () => Response.json([own, paid]);
      renderApp('/contrats/paiements');
      await userEvent.click(await all('Théâtre'));
      await userEvent.click(tab(/^Payés/));
      expect(screen.getByText('Aucun contrat choisi')).toBeDefined();
      expect(screen.queryByLabelText('Payés le')).toBeNull();
      await choose('Employeur', 'Théâtre');
      expect(tab(/^À payer/).textContent).toBe('À payer 1');
      await userEvent.click(screen.getByRole('checkbox', { name: /Payé le 05\/07\/2026/ }));
      await userEvent.click(screen.getByRole('button', { name: 'Remettre à payer' }));
      expect(await screen.findByText('1 contrat remis à payer.')).toBeDefined();
      expect(sentBody('PUT /api/payments')).toEqual({ contractIds: ['c6'], paidOn: null });

      await choose('Employeur', 'Festival');
      expect(screen.getByText('Aucun contrat dans cette liste.')).toBeDefined();
    });

    it('lead to the contract, then come back to the same list', async () => {
      answers['GET /api/contracts'] = () => Response.json([paid]);
      renderApp('/contrats/paiements?paiement=payees&employeur=a');
      answers['PUT /api/contracts/c6'] = () => Response.json(paid);
      await userEvent.click(await screen.findByRole('link', { name: /^Modifier Théâtre/ }));
      expect(await screen.findByRole('heading', { name: 'Modifier le contrat' })).toBeDefined();
      await userEvent.click(screen.getByRole('button', { name: /^Enregistrer/ }));
      expect(await screen.findByRole('region', { name: 'Reste à payer' })).toBeDefined();
      expect(tab(/^Payés/).getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByRole('combobox', { name: 'Employeur' }).textContent).toContain('Théâtre');
    });

    it('unfold a long list before selecting all of it', async () => {
      const contracts = Array.from({ length: 12 }, (_, index) => {
        const day = `2026-06-${String(index + 1).padStart(2, '0')}`;
        const entries = [{ ...first, id: `d${String(index)}`, date: day }];
        return { ...contract, id: `m${String(index)}`, startDate: day, endDate: day, entries };
      });
      answers['GET /api/contracts'] = () => Response.json(contracts);
      renderApp('/contrats/paiements');
      const box = await all('Théâtre');
      expect(boxes('Théâtre')).toHaveLength(10);
      // The oldest ones are the most urgent.
      expect(screen.getByRole('checkbox', { name: /^1 juin 2026/ })).toBe(boxes('Théâtre')[0]);
      expect(screen.getByRole('button', { name: 'Afficher les 2 autres contrats' })).toBeDefined();
      await userEvent.click(box);
      expect(boxes('Théâtre')).toHaveLength(12);
      await userEvent.click(screen.getByRole('checkbox', { name: /12 juin 2026/ }));
      expect(box.indeterminate).toBe(true);
      expect(screen.getByText('11 contrats')).toBeDefined();
    });

    it('explain a refusal, and keep the selection', async () => {
      answers['PUT /api/payments'] = refuse(404, 'NOT_FOUND');
      renderApp('/contrats/paiements');
      await userEvent.click(await all('Théâtre'));
      await userEvent.click(screen.getByRole('button', { name: 'Marquer comme payés' }));
      expect((await screen.findByRole('alert')).textContent).toContain('n’existe plus');
      expect(boxes('Théâtre')[0]).toHaveProperty('checked', true);
    });
  });

  describe('export', () => {
    const button = () => screen.findByRole('button', { name: 'Exporter les dates' });
    const saved = () => {
      const [name, , text] = vi.mocked(downloadText).mock.lastCall ?? [];
      return { name, lineCount: text?.trim().split('\r\n').length };
    };

    beforeEach(() => {
      const [first] = contract.entries;
      const other = { ...contract, id: 'c2', annexe: '8', entries: [{ ...first, id: 'e4' }] };
      answers['GET /api/contracts'] = () => Response.json([contract, other]);
    });

    it('saves every date without a filter', async () => {
      renderApp('/contrats');
      expect(
        await screen.findByText(/avec 3 dates : celles des contrats affichés\./),
      ).toBeDefined();
      await userEvent.click(await button());
      expect(saved()).toEqual({ name: 'cachets.csv', lineCount: 4 });
    });

    it('saves the dates of the contracts that match the filters', async () => {
      renderApp('/contrats');
      await choose('Annexe', 'Annexe 8 (techniciens)');
      expect(await screen.findByText(/avec 1 date : celles des contrats affichés\./)).toBeDefined();
      await userEvent.click(await button());
      expect(saved()).toEqual({ name: 'cachets.csv', lineCount: 2 });
    });

    it('leaves out the dates of these contracts that are outside the period', async () => {
      const [first, second] = contract.entries;
      const long = {
        ...contract,
        endDate: '2026-06-30',
        entries: [first, { ...second, date: '2026-06-20' }],
      };
      answers['GET /api/contracts'] = () => Response.json([long]);
      renderApp('/contrats?du=2026-06-15');
      expect(await screen.findByText(/avec 1 date .* dans la période choisie/)).toBeDefined();
      await userEvent.click(await button());
      expect(saved()).toEqual({ name: 'cachets-du-2026-06-15.csv', lineCount: 2 });
    });

    it('is not possible without any date', async () => {
      const long = { ...contract, endDate: '2026-06-30' };
      answers['GET /api/contracts'] = () => Response.json([long]);
      renderApp('/contrats?du=2026-06-25');
      expect(await screen.findByText('Aucune date à exporter dans cette période.')).toBeDefined();
      expect(await button()).toHaveProperty('disabled', true);
    });
  });

  describe('import', () => {
    const table = [
      'Date\tEmployeur\tLibellé\tHeures\tCouleur',
      '01/09/2026\tTHEATRE\tTartuffe\t\trouge',
      '02/09/2026\tCompagnie\t\t7,5\t',
    ].join('\n');
    const field = () => screen.findByLabelText('Ou tableau copié depuis un tableur');
    const check = async (text: string) => {
      fireEvent.change(await field(), { target: { value: text } });
      await userEvent.click(screen.getByRole('button', { name: 'Vérifier le tableau' }));
    };

    it('shows the contracts of a table, then creates them', async () => {
      answers['POST /api/contracts/import'] = () => new Response(null, { status: 204 });
      renderApp('/contrats');
      await userEvent.click(await screen.findByRole('link', { name: 'Importer des contrats' }));
      await check(table);
      expect(screen.getByText(/Colonnes ignorées/).textContent).toContain('Couleur');
      expect(screen.getByRole('combobox', { name: 'Compagnie' })).toBeDefined();
      expect(screen.queryByRole('combobox', { name: 'THEATRE' })).toBeNull();
      await userEvent.click(screen.getByRole('button', { name: 'Importer 2 contrats (2 dates)' }));
      expect(await screen.findByText('2 contrats importés.')).toBeDefined();
      expect(sentBody('POST /api/contracts/import')).toMatchObject({
        contracts: [
          { employer: { id: contract.employerId }, label: 'Tartuffe', startDate: '2026-09-01' },
          { employer: { name: 'Compagnie' }, entries: [{ basis: 'hours', hours: 7.5 }] },
        ],
      });
    });

    it('leaves out what seems to be entered already', async () => {
      answers['GET /api/contracts'] = () => Response.json([contract]);
      renderApp('/contrats/import');
      const [entry] = contract.entries;
      await check(`Date;Employeur\n${entry?.date ?? ''};Théâtre`);
      const box = screen.getByRole('checkbox', { name: /Peut-être déjà saisi/ });
      expect(box).toHaveProperty('checked', false);
      expect(screen.getByRole('button', { name: 'Aucun contrat à importer' })).toHaveProperty(
        'disabled',
        true,
      );
      await userEvent.click(box);
      expect(screen.getByRole('button', { name: 'Importer 1 contrat (1 date)' })).toBeDefined();
    });

    it('explains the errors, and imports nothing until they are corrected', async () => {
      renderApp('/contrats/import');
      await check('Date;Employeur\n31/02/2026;Théâtre');
      expect(screen.getByRole('alert').textContent).toContain('Ligne 2 : la date « 31/02/2026 »');
      expect(screen.queryByRole('button', { name: /^Importer/ })).toBeNull();
    });

    it('reads a file, and discards the check when the table changes', async () => {
      renderApp('/contrats/import');
      const file = new File([table], 'dates.csv', { type: 'text/csv' });
      await userEvent.upload(await screen.findByLabelText('Fichier CSV'), file);
      await waitFor(async () => {
        expect(await field()).toHaveProperty('value', table);
      });
      await userEvent.click(screen.getByRole('button', { name: 'Vérifier le tableau' }));
      expect(screen.getByRole('heading', { name: 'Vérification' })).toBeDefined();
      await userEvent.type(await field(), ' ');
      expect(screen.queryByRole('heading', { name: 'Vérification' })).toBeNull();
    });
  });

  describe('calendar', () => {
    const textOf = (element: Element | null) => element?.textContent.replace(/\s/g, ' ');
    const totals = (label: string) => textOf(screen.getByText(label).parentElement);
    const spread = { ...contract, endDate: '2026-06-03' };

    beforeEach(() => {
      answers['GET /api/contracts'] = () => Response.json([spread]);
    });

    it('opens on the current month', async () => {
      renderApp();
      await userEvent.click(await screen.findByRole('link', { name: 'Calendrier' }));
      const day = await screen.findByRole('link', { current: 'date' });
      expect(day.textContent).toBe(String(new Date().getDate()));
      expect(screen.getByText('Aucune date.')).toBeDefined();
    });

    it('creates a contract on an empty day, then comes back', async () => {
      answers['POST /api/contracts'] = () => Response.json(contract, { status: 201 });
      renderApp('/calendrier?mois=2026-06');
      await userEvent.click(
        await screen.findByRole('link', { name: 'Ajouter un contrat le vendredi 12 juin 2026' }),
      );
      expect((await screen.findByLabelText<HTMLInputElement>('Début du contrat')).value).toBe(
        '12/06/2026',
      );
      await pick('Employeur', 'Théâtre');
      await save();
      expect(await screen.findByRole('heading', { name: 'juin 2026' })).toBeDefined();
      expect(sentBody('POST /api/contracts')).toMatchObject({
        startDate: '2026-06-12',
        endDate: '2026-06-12',
        entries: [{ date: '2026-06-12' }],
      });
    });

    it('opens the contract of a day, then goes back to the month', async () => {
      renderApp('/calendrier?mois=2026-06');
      await userEvent.click(
        await screen.findByRole('button', {
          name: 'lundi 1 juin 2026 ; Théâtre, Annexe 10 (artistes), à payer',
        }),
      );
      const dialog = within(screen.getByRole('dialog'));
      expect(dialog.getByText('L’Avare')).toBeDefined();
      expect(dialog.getByText('Terminé')).toBeDefined();
      await userEvent.click(dialog.getByRole('link', { name: /^Modifier Théâtre/ }));
      expect(await screen.findByLabelText('Début du contrat')).toBeDefined();
      await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
      expect(await screen.findByRole('heading', { name: 'juin 2026' })).toBeDefined();
    });

    it('marks the anniversary of the latest rights only', async () => {
      const rights = (contractEndDate: string, anniversaryDate: string) => ({
        id: anniversaryDate,
        annexe: '10',
        contractEndDate,
        anniversaryDate,
        dailyAllowanceCents: null,
        paidLeaveWaitingDays: null,
        salaryWaitingDays: null,
        remainingDays: null,
        remainingOn: null,
      });
      answers['GET /api/entitlements'] = () =>
        Response.json([rights('2025-06-12', '2026-06-12'), rights('2025-06-10', '2026-06-10')]);
      renderApp('/calendrier?annee=2026');
      const month = await screen.findByRole('link', { name: /juin 2026.*Date anniversaire/ });
      expect(screen.getAllByText(/^Date anniversaire/)).toHaveLength(1);
      await userEvent.click(month);
      expect(
        screen.getByRole('link', {
          name: 'Ajouter un contrat le vendredi 12 juin 2026, date anniversaire',
        }),
      ).toBeDefined();
      expect(screen.getAllByRole('link', { name: /, date anniversaire$/ })).toHaveLength(1);
    });

    it('lists the contracts of the month, and says which ones are not signed', async () => {
      const pending = { ...spread, id: 'c3', status: 'pending', label: 'Phèdre' };
      const later = { ...spread, id: 'c4', startDate: '2026-07-01', endDate: '2026-07-01' };
      answers['GET /api/contracts'] = () => Response.json([later, pending, spread]);
      renderApp('/calendrier?mois=2026-06');
      const list = within(await screen.findByRole('list', { name: 'Dates du mois' }));
      const [first, second, ...others] = list.getAllByRole('link');
      expect(others).toHaveLength(0);
      expect(first?.textContent).toContain('Phèdre');
      expect(first?.textContent).toContain('En attente de signature');
      expect(second?.textContent).toContain('À payer');
      expect(second?.getAttribute('href')).toBe('/calendrier/contrats/c1?mois=2026-06');
    });

    it('shows the days of a contract that have no date', async () => {
      renderApp('/calendrier?mois=2026-06');
      await userEvent.click(
        await screen.findByRole('button', { name: 'mercredi 3 juin 2026 ; en contrat, Théâtre' }),
      );
      const dialog = within(screen.getByRole('dialog'));
      expect(dialog.getByText(/^Aucune date saisie ce jour/)).toBeDefined();
      const link = dialog.getByRole('link', { name: 'Ajouter un contrat' });
      expect(link.getAttribute('href')).toContain('date=2026-06-03');
    });

    it('shows the absences and the trainings, and comes back once one is changed', async () => {
      const maternity = {
        id: 'p',
        kind: 'maternity',
        startDate: '2026-06-02',
        endDate: '2026-07-10',
        hours: null,
      };
      answers['GET /api/credited-periods'] = () => Response.json([maternity]);
      answers['PUT /api/credited-periods/p'] = () => Response.json(maternity);
      renderApp('/calendrier?annee=2026');
      const months = within(await screen.findByRole('list', { name: 'Mois' }));
      expect(textOf(months.getByRole('link', { name: /juillet 2026/ }))).toContain('Maternité');
      expect(textOf(months.getByRole('link', { name: /mai 2026/ }))).not.toContain('Maternité');
      await userEvent.click(months.getByRole('link', { name: /juin 2026/ }));
      // On the same day as a date, then as a contract.
      expect(
        screen.getByRole('button', { name: /^mardi 2 juin 2026.*Théâtre.*; Maternité$/ }),
      ).toBeDefined();
      expect(
        screen.getByRole('button', { name: /^mercredi 3 juin.*en contrat.*; Maternité$/ }),
      ).toBeDefined();
      await userEvent.click(
        screen.getByRole('button', { name: 'vendredi 12 juin 2026 ; Maternité' }),
      );
      const dialog = within(screen.getByRole('dialog'));
      expect(dialog.getByText('Aucune date saisie ce jour.')).toBeDefined();
      await userEvent.click(dialog.getByRole('link', { name: 'Modifier Maternité' }));
      expect(await screen.findByRole('dialog', { name: 'Modifier la période' })).toBeDefined();
      await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
      expect(await screen.findByRole('heading', { name: 'juin 2026' })).toBeDefined();
    });

    it('sums up the month, past dates apart from the others', async () => {
      const upcoming = {
        ...contract,
        id: 'c2',
        startDate: '2099-12-30',
        endDate: '2099-12-31',
        entries: [{ ...cachet, id: 'e9', date: '2099-12-31' }],
      };
      const unknownGross = { ...cachet, id: 'e8', grossCents: null };
      answers['GET /api/contracts'] = () =>
        Response.json([upcoming, { ...spread, entries: [...contract.entries, unknownGross] }]);
      renderApp('/calendrier?mois=2026-06');
      const expected = '2 cachets · 7,5 h301,00 € brut, sans compter 1 date au brut à compléter';
      await screen.findByText('Passées');
      expect(totals('Passées')).toBe(`Passées${expected}`);
      expect(totals('Total')).toBe(`Total${expected}`);
      expect(screen.queryByText('Aujourd’hui ou à venir', { selector: 'dt' })).toBeNull();

      cleanup();
      renderApp('/calendrier?mois=2099-12');
      await screen.findByText('Total');
      expect(screen.queryByText('Passées')).toBeNull();
      expect(totals('Total')).toBe('Total1 cachet150,50 € brut');
      // No contract can come later.
      expect(screen.getByRole('button', { name: 'Mois suivant' })).toHaveProperty('disabled', true);
    });

    it('moves by month and by year, and opens a month of the year', async () => {
      renderApp('/calendrier?mois=2025-12');
      await userEvent.click(await screen.findByRole('link', { name: 'Mois suivant' }));
      expect(screen.getByRole('heading', { name: 'janvier 2026' })).toBeDefined();
      await userEvent.click(screen.getByRole('link', { name: 'Année' }));
      const months = within(screen.getByRole('list', { name: 'Mois' }));
      expect(months.getAllByRole('listitem')).toHaveLength(12);
      const june = months.getByRole('link', { name: /juin 2026/ });
      expect(textOf(june)).toContain('1 cachet · 7,5 h1 contrat reste à payer');

      await userEvent.click(screen.getByRole('link', { name: 'Année suivante' }));
      expect(screen.getByRole('heading', { name: '2027' })).toBeDefined();
      expect(screen.getByText('Aucune date.')).toBeDefined();
      await userEvent.click(screen.getByRole('link', { name: 'Année précédente' }));
      await userEvent.click(screen.getByRole('link', { name: /juin 2026/ }));
      expect(screen.getByRole('heading', { name: 'juin 2026' })).toBeDefined();
    });
  });

  it('explains that one does not exist', async () => {
    renderApp('/contrats/unknown');
    expect(await screen.findByText('Ce contrat n’existe pas, ou a été supprimé.')).toBeDefined();
  });
});

describe('invitations', () => {
  const pending = { id: 'a', label: 'Camille', email: null, createdAt: date, expiresAt: date };
  const member = { ...signedIn, user: { ...signedIn.user, role: 'member' } };

  it('creates a link, copies it, then revokes it', async () => {
    let list: object[] = [];
    answers['GET /api/admin/invitations'] = () => Response.json(list);
    answers['POST /api/admin/invitations'] = () => {
      list = [pending];
      return Response.json({ invitation: pending, token: 'secret' }, { status: 201 });
    };
    answers['DELETE /api/admin/invitations/a'] = () => {
      list = [];
      return new Response(null, { status: 204 });
    };
    const user = userEvent.setup();
    renderApp();
    await user.click(await screen.findByRole('button', { name: accountMenu }));
    await user.click(await screen.findByRole('menuitem', { name: 'Administration' }));
    expect(await screen.findByText('Aucune invitation en attente.')).toBeDefined();
    await user.type(screen.getByLabelText('Pour qui ? (facultatif)'), 'Camille');
    await user.click(screen.getByRole('button', { name: 'Créer un lien' }));

    const link = await screen.findByLabelText<HTMLInputElement>('Lien d’invitation');
    expect(link.value).toBe(`${window.location.origin}/invitation#secret`);
    expect(sentBody('POST /api/admin/invitations')).toEqual({ label: 'Camille' });
    await user.click(screen.getByRole('button', { name: 'Copier' }));
    expect(await screen.findByText('Copié.')).toBeDefined();
    expect(await navigator.clipboard.readText()).toBe(link.value);

    await user.click(
      await screen.findByRole('button', { name: 'Révoquer l’invitation : Camille' }),
    );
    expect(await screen.findByText('Aucune invitation en attente.')).toBeDefined();
    expect(screen.queryByLabelText('Lien d’invitation')).toBeNull();
  });

  it('selects the link when the browser does not allow copying it', async () => {
    answers['GET /api/admin/invitations'] = () => Response.json([]);
    answers['POST /api/admin/invitations'] = () =>
      Response.json({ invitation: pending, token: 'secret' }, { status: 201 });
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('Not allowed'));
    renderApp('/administration');
    await user.click(await screen.findByRole('button', { name: 'Créer un lien' }));
    await user.click(await screen.findByRole('button', { name: 'Copier' }));
    expect(await screen.findByText(/copiez le texte sélectionné/)).toBeDefined();
    const link = screen.getByLabelText<HTMLInputElement>('Lien d’invitation');
    expect(link.selectionEnd).toBe(link.value.length);
  });

  it('hides the administration from other accounts', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(member);
    renderApp('/administration');
    expect(await screen.findByRole('heading', { name: 'Page introuvable' })).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: accountMenu }));
    expect(await screen.findByRole('menuitem', { name: 'Réglages' })).toBeDefined();
    expect(screen.queryByRole('menuitem', { name: 'Administration' })).toBeNull();
  });

  it('creates an account from a link', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['POST /api/invitations/check'] = () => Response.json({ email: null, expiresAt: date });
    answers['POST /api/auth/sign-up/email'] = refuse(409, 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL');
    renderApp('/invitation#secret');
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'camille@example.org');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'a long password');
    await userEvent.type(screen.getByLabelText('Confirmer le mot de passe'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Créer le compte' }));
    expect((await screen.findByRole('alert')).textContent).toContain('déjà cette adresse');
    expect(sentBody('POST /api/invitations/check')).toEqual({ token: 'secret' });
    expect(sentBody('POST /api/auth/sign-up/email')).toEqual({
      name: '',
      invitationToken: 'secret',
      email: 'camille@example.org',
      password: 'a long password',
    });

    answers['GET /api/auth/get-session'] = () => Response.json(member);
    answers['POST /api/auth/sign-up/email'] = () => Response.json(member, { status: 201 });
    await userEvent.click(screen.getByRole('button', { name: 'Créer le compte' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeDefined();
  });

  it('explains that a link no longer works', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['POST /api/invitations/check'] = refuse(404, 'INVALID_INVITATION');
    renderApp('/invitation#used');
    expect(await screen.findByText(/n’est plus valable/)).toBeDefined();
    await userEvent.click(screen.getByRole('link', { name: 'J’ai déjà un compte' }));
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeDefined();
  });

  it('asks to sign out before using a link', async () => {
    answers['POST /api/auth/sign-out'] = success;
    answers['POST /api/invitations/check'] = () => Response.json({ email: null, expiresAt: date });
    renderApp('/invitation#secret');
    expect(await screen.findByRole('heading', { name: 'Déjà connecté' })).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    expect(await screen.findByRole('button', { name: 'Créer le compte' })).toBeDefined();
  });
});

describe('legal notice', () => {
  const heading = { level: 1, name: 'Mentions légales et confidentialité' };

  it('opens from the sign-in form, without what is missing', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['GET /api/legal-notice'] = () =>
      Response.json({ ...legalNotice, publisherName: 'Asso', publisherEmail: 'asso@example.org' });
    renderApp();
    await userEvent.click(await screen.findByRole('link', { name: heading.name }));
    expect(await screen.findByRole('heading', heading)).toBeDefined();
    expect(await screen.findByText('Asso')).toBeDefined();
    expect(screen.queryByText('Téléphone')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Hébergeur' })).toBeNull();
    // Of the publisher, and to exercise one's rights.
    expect(screen.getAllByRole('link', { name: 'asso@example.org' })).toHaveLength(2);

    await userEvent.click(screen.getByRole('link', { name: 'Se connecter' }));
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeDefined();
  });

  it('keeps the navigation once signed in', async () => {
    renderApp('/mentions-legales');
    expect(await screen.findByRole('heading', heading)).toBeDefined();
    expect(await navigationLink('Contrats')).toBeDefined();
  });

  it('is filled in by the administrator', async () => {
    const saved = { ...legalNotice, publisherName: 'Asso', hostAddress: '1 rue A\n75001 Paris' };
    answers['PUT /api/admin/legal-notice'] = () => Response.json(saved);
    renderApp('/administration');
    expect(await screen.findByText(/^Non renseigné : nom de l’éditeur/)).toBeDefined();
    await userEvent.click(screen.getByRole('link', { name: 'Modifier les mentions légales' }));
    await userEvent.type(await screen.findByLabelText('Nom de l’éditeur'), 'Asso');
    await userEvent.type(
      screen.getByLabelText('Adresse de l’hébergeur'),
      '1 rue A{Enter}75001 Paris',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitForDrawerToClose();
    expect(sentBody('PUT /api/admin/legal-notice')).toEqual(saved);
    expect(screen.getByText(/^Non renseigné : adresse de l’éditeur/)).toBeDefined();
  });
});

describe('administration', () => {
  const own = { ...account, disabled: false, hasSecondFactor: false, createdAt: date };
  const other = { ...own, id: '2', email: 'other@example.org', role: 'member' };

  it('opens and closes registration', async () => {
    let saved = settings;
    answers['GET /api/admin/settings'] = () => Response.json(saved);
    answers['PUT /api/admin/settings'] = () => {
      saved = { ...saved, openRegistration: !saved.openRegistration };
      return Response.json(saved);
    };
    renderApp('/administration');
    const control = await screen.findByRole('switch', {
      name: 'Inscriptions libres',
    });
    await waitFor(() => {
      expect(control.getAttribute('aria-disabled')).toBeNull();
    });
    await userEvent.click(control);
    await waitFor(() => {
      expect(control.getAttribute('aria-checked')).toBe('true');
    });
    expect(sentBody('PUT /api/admin/settings')).toEqual({ ...settings, openRegistration: true });
  });

  it('turns the captcha on, and tells visitors about it', async () => {
    answers['PUT /api/admin/settings'] = () => Response.json({ ...settings, captcha: true });
    renderApp('/administration');
    const control = await screen.findByRole('switch', { name: 'Captcha' });
    await waitFor(() => {
      expect(control.getAttribute('aria-disabled')).toBeNull();
    });
    await userEvent.click(control);
    await waitFor(() => {
      expect(control.getAttribute('aria-checked')).toBe('true');
    });
    expect(sentBody('PUT /api/admin/settings')).toEqual({ ...settings, captcha: true });
    cleanup();

    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['GET /api/sign-in-options'] = () => Response.json({ ...signInOptions, captcha: true });
    renderApp();
    expect(await screen.findByText(/Aucun autre site n’est contacté/)).toBeDefined();
  });

  it('names Cloudflare wherever Turnstile is used', async () => {
    answers['GET /api/sign-in-options'] = () =>
      Response.json({ ...signInOptions, captcha: true, turnstile: true });
    renderApp('/administration');
    expect(await screen.findByText(/Si Cloudflare est en panne/)).toBeDefined();
    cleanup();
    renderApp('/mentions-legales');
    expect(await screen.findByText(/Cloudflare reçoit/)).toBeDefined();
    cleanup();
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    renderApp();
    expect(await screen.findByText(/Cloudflare Turnstile vérifie/)).toBeDefined();
  });

  it('describes Matomo where it is used, and lets visitors refuse it', async () => {
    renderApp('/mentions-legales');
    expect(await screen.findByText(/Il n’y a ni mesure d’audience/)).toBeDefined();
    expect(screen.queryByRole('switch', { name: 'Compter mes visites' })).toBeNull();
    cleanup();

    const matomo = { endpoint: 'https://stats.example.org/matomo.php', siteId: 1 };
    answers['GET /api/sign-in-options'] = () => Response.json({ ...signInOptions, matomo });
    renderApp('/mentions-legales');
    const control = await screen.findByRole('switch', { name: 'Compter mes visites' });
    expect(screen.getByText('stats.example.org')).toBeDefined();
    expect(screen.queryByText(/Il n’y a ni mesure d’audience/)).toBeNull();
    expect(control.getAttribute('aria-checked')).toBe('true');
    await userEvent.click(control);
    expect(control.getAttribute('aria-checked')).toBe('false');
    expect(localStorage.getItem('smi-audience')).toBe('refused');
    await userEvent.click(control);
    expect(localStorage.getItem('smi-audience')).toBeNull();
    cleanup();

    Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true });
    try {
      renderApp('/mentions-legales');
      expect(await screen.findByText(/Votre navigateur demande aux sites/)).toBeDefined();
      expect(screen.queryByRole('switch', { name: 'Compter mes visites' })).toBeNull();
    } finally {
      Reflect.deleteProperty(navigator, 'doNotTrack');
    }
  });

  it('leaves registration closed when the change fails', async () => {
    answers['PUT /api/admin/settings'] = () => new Response(null, { status: 500 });
    renderApp('/administration');
    const control = await screen.findByRole('switch', { name: 'Inscriptions libres' });
    await waitFor(() => {
      expect(control.getAttribute('aria-disabled')).toBeNull();
    });
    await userEvent.click(control);
    expect(await screen.findByRole('alert')).toBeDefined();
    expect(control.getAttribute('aria-checked')).toBe('false');
  });

  it('creates a password reset link, then disables and enables the account', async () => {
    let accounts = [own, other];
    answers['GET /api/admin/accounts'] = () => Response.json(accounts);
    answers['POST /api/admin/accounts/2/password-reset'] = () =>
      Response.json({ token: 'secret', expiresAt: date }, { status: 201 });
    const change = (disabled: boolean) => () => {
      accounts = [own, { ...other, disabled }];
      return Response.json({ user: {} });
    };
    answers['POST /api/auth/admin/ban-user'] = change(true);
    answers['POST /api/auth/admin/unban-user'] = change(false);
    renderApp('/administration');
    const menu = 'Autres actions pour other@example.org';
    await act(menu, 'Réinitialiser le mot de passe');
    const link = await screen.findByLabelText<HTMLInputElement>('Lien de réinitialisation');
    expect(link.value).toBe(`${window.location.origin}/nouveau-mot-de-passe#secret`);

    await userEvent.click(screen.getByRole('button', { name: 'Désactiver other@example.org' }));
    const enable = await screen.findByRole('button', { name: 'Réactiver other@example.org' });
    expect(sentBody('POST /api/auth/admin/ban-user')).toEqual({ userId: '2' });
    expect(screen.queryByLabelText('Lien de réinitialisation')).toBeNull();
    expect(screen.queryByRole('button', { name: menu })).toBeNull();
    await userEvent.click(enable);
    expect(await screen.findByRole('button', { name: menu })).toBeDefined();
  });

  it('offers no action on the administrator', async () => {
    answers['GET /api/admin/accounts'] = () => Response.json([own]);
    renderApp('/administration');
    expect(await screen.findByText('Administrateur')).toBeDefined();
    const page = within(screen.getByRole('main'));
    expect(page.queryByRole('button', { name: /camille@example.org/ })).toBeNull();
  });
});

describe('account deletion', () => {
  const asMember = () => Response.json({ ...signedIn, user: { ...signedIn.user, role: 'member' } });
  const deleted = () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    return Response.json({ success: true, message: 'User deleted' });
  };

  it('asks for the password, then goes back to the sign-in form', async () => {
    answers['GET /api/auth/get-session'] = asMember;
    answers['POST /api/auth/delete-user'] = refuse(400, 'INVALID_PASSWORD');
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer mon compte' }));
    await userEvent.type(screen.getByLabelText('Votre mot de passe'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer définitivement' }));
    expect((await screen.findByRole('alert')).textContent).toContain('incorrect');

    answers['POST /api/auth/delete-user'] = deleted;
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer définitivement' }));
    expect(await screen.findByRole('button', { name: 'Se connecter' })).toBeDefined();
    expect(sentBody('POST /api/auth/delete-user')).toEqual({ password: 'a long password' });
    expect(screen.getByRole('status').textContent).toContain('ont été supprimés');

    // Coming back to the tab reads the session again.
    const reads = () =>
      fetchMock.mock.calls.filter((sent) => nameOf(sent) === 'GET /api/auth/get-session').length;
    const before = reads();
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60_000 });
    window.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => {
      expect(reads()).toBeGreaterThan(before);
    });
    vi.useRealTimers();
    expect((await screen.findByRole('status')).textContent).toContain('ont été supprimés');
  });

  it('asks to confirm, or to sign in again, when there is no password', async () => {
    answers['GET /api/auth/get-session'] = asMember;
    answers['GET /api/account/sign-in-methods'] = () =>
      Response.json({ ...localMethods, password: false });
    answers['POST /api/auth/delete-user'] = refuse(400, 'SESSION_EXPIRED');
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer mon compte' }));
    await confirmDeletion();
    expect((await screen.findByRole('alert')).textContent).toContain('moins de 24 heures');

    answers['POST /api/auth/delete-user'] = deleted;
    await confirmDeletion();
    expect(await screen.findByText(/ont été supprimés/)).toBeDefined();
  });

  it('is explained, but not offered, to the administrator', async () => {
    renderApp('/reglages');
    expect(await screen.findByText(/administrateur ne peut pas être supprimé/)).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Supprimer mon compte' })).toBeNull();
  });
});

describe('open registration', () => {
  beforeEach(() => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
  });

  it('creates an account from the sign-in form', async () => {
    answers['GET /api/sign-in-options'] = () =>
      Response.json({ ...signInOptions, openRegistration: true });
    answers['POST /api/auth/sign-up/email'] = () => {
      answers['GET /api/auth/get-session'] = () => Response.json(signedIn);
      return Response.json(signedIn, { status: 201 });
    };
    renderApp();
    await userEvent.click(await screen.findByRole('link', { name: 'Créer un compte' }));
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'camille@example.org');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'a long password');
    await userEvent.type(screen.getByLabelText('Confirmer le mot de passe'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Créer le compte' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeDefined();
    expect(sentBody('POST /api/auth/sign-up/email')).toEqual({
      name: '',
      email: 'camille@example.org',
      password: 'a long password',
    });
  });

  it('is neither offered nor accessible when it is closed', async () => {
    renderApp('/inscription');
    expect(await screen.findByText(/inscriptions sont fermées/)).toBeDefined();
    expect(screen.queryByLabelText('Adresse e-mail')).toBeNull();
    await userEvent.click(screen.getByRole('link', { name: 'J’ai déjà un compte' }));
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeDefined();
    expect(screen.queryByRole('link', { name: 'Créer un compte' })).toBeNull();
  });
});

describe('OpenID Connect', () => {
  const oidc = { label: 'Authentik', providerId: 'oidc-1' };
  const redirect = { url: 'https://auth.example.org/authorize?state=1', redirect: false };
  const sent = {
    provider: 'oidc-1',
    errorCallbackURL: '/connexion-externe',
    disableRedirect: true,
  };
  const button = { name: 'Continuer avec Authentik' };

  it('signs in with the provider, next to the password', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['GET /api/sign-in-options'] = () => Response.json({ ...signInOptions, oidc });
    answers['POST /api/auth/sign-in/social'] = refuse(502, 'PROVIDER_NOT_FOUND');
    renderApp();
    await userEvent.click(await screen.findByRole('button', button));
    expect((await screen.findByRole('alert')).textContent).toContain('ne répond pas');
    expect(screen.getByLabelText('Mot de passe')).toBeDefined();
    expect(openWebsite).not.toHaveBeenCalled();

    answers['POST /api/auth/sign-in/social'] = () => Response.json(redirect);
    await userEvent.click(screen.getByRole('button', button));
    await waitFor(() => {
      expect(openWebsite).toHaveBeenCalledWith(redirect.url);
    });
    expect(sentBody('POST /api/auth/sign-in/social')).toEqual({ ...sent, callbackURL: '/' });
  });

  it('still offers the password when the options are unknown', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['GET /api/sign-in-options'] = () => new Response(null, { status: 500 });
    renderApp();
    expect(await screen.findByLabelText('Mot de passe')).toBeDefined();
  });

  it('creates an account from an invitation', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['GET /api/sign-in-options'] = () => Response.json({ ...signInOptions, oidc });
    answers['POST /api/invitations/check'] = () =>
      Response.json({ email: null, expiresAt: '2026-12-23T10:00:00.000Z' });
    answers['POST /api/auth/sign-in/social'] = () => Response.json(redirect);
    renderApp('/invitation#secret');
    await userEvent.click(await screen.findByRole('button', button));
    await waitFor(() => {
      expect(openWebsite).toHaveBeenCalledWith(redirect.url);
    });
    expect(sentBody('POST /api/auth/sign-in/social')).toEqual({
      ...sent,
      callbackURL: '/',
      additionalData: { invitationToken: 'secret' },
    });
  });

  it('links the account, then unlinks it', async () => {
    let accountId: string | null = null;
    answers['GET /api/sign-in-options'] = () => Response.json({ ...signInOptions, oidc });
    answers['GET /api/account/sign-in-methods'] = () =>
      Response.json({ ...localMethods, oidc: { label: oidc.label, accountId } });
    answers['POST /api/auth/link-social'] = () => Response.json(redirect);
    answers['POST /api/auth/unlink-account'] = () => {
      accountId = null;
      return success();
    };
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Lier mon compte' }));
    await waitFor(() => {
      expect(openWebsite).toHaveBeenCalledWith(redirect.url);
    });
    cleanup();

    accountId = 'identity';
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Délier mon compte' }));
    expect(await screen.findByRole('button', { name: 'Lier mon compte' })).toBeDefined();
    expect(sentBody('POST /api/auth/unlink-account')).toEqual({ accountId: 'identity' });
  });

  it('does not offer to remove the only way to sign in', async () => {
    answers['GET /api/sign-in-options'] = () => Response.json({ ...signInOptions, oidc });
    answers['GET /api/account/sign-in-methods'] = () =>
      Response.json({
        ...localMethods,
        password: false,
        oidc: { label: oidc.label, accountId: 'identity' },
      });
    renderApp('/reglages');
    expect(await screen.findByText(/seul moyen de connexion/)).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Délier mon compte' })).toBeNull();
    expect(screen.queryByLabelText('Mot de passe actuel')).toBeNull();
  });

  it('shows the provider and its settings to the administrator', async () => {
    answers['GET /api/admin/oidc'] = () =>
      Response.json({
        ...oidc,
        issuer: 'https://auth.example.org',
        clientId: 'smi',
        redirectUri: 'https://smi.example.org/api/oidc/callback',
        reachable: false,
      });
    answers['PUT /api/admin/settings'] = () =>
      Response.json({ ...settings, openOidcRegistration: true });
    renderApp('/administration');
    expect(await screen.findByText('Injoignable')).toBeDefined();
    expect(screen.getByText('https://smi.example.org/api/oidc/callback')).toBeDefined();
    const name = 'Inscription avec Authentik';
    const control = await screen.findByRole('switch', { name });
    await waitFor(() => {
      expect(control.getAttribute('aria-disabled')).toBeNull();
    });
    await userEvent.click(control);
    await waitFor(() => {
      expect(control.getAttribute('aria-checked')).toBe('true');
    });
    expect(sentBody('PUT /api/admin/settings')).toEqual({
      ...settings,
      openOidcRegistration: true,
    });
  });

  it('hides the settings of a provider that is not configured', async () => {
    renderApp('/administration');
    expect(await screen.findByText(/Aucun fournisseur n’est configuré/)).toBeDefined();
    expect(screen.queryByRole('switch', { name: /^Inscription avec/ })).toBeNull();
  });

  it.each([
    ['REGISTRATION_CLOSED', /inscriptions sont fermées/],
    ['account_not_linked', /puis liez-le depuis les réglages/],
    ['anything', /a échoué/],
  ])('explains the failure "%s"', async (code, message) => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    renderApp(`/connexion-externe?error=${code}`);
    expect(await screen.findByText(message)).toBeDefined();
    await userEvent.click(await screen.findByRole('link', { name: 'Revenir à la connexion' }));
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeDefined();
  });
});

describe('password reset', () => {
  it('chooses a new password from a link', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['POST /api/password-resets/check'] = () =>
      Response.json({ email: 'camille@example.org', expiresAt: date });
    answers['POST /api/auth/reset-password'] = success;
    answers['POST /api/auth/sign-in/email'] = () => {
      answers['GET /api/auth/get-session'] = () => Response.json(signedIn);
      return Response.json({ redirect: false });
    };
    renderApp('/nouveau-mot-de-passe#secret');
    expect(await screen.findByText(/Pour le compte camille@example.org/)).toBeDefined();
    const confirmation = screen.getByLabelText('Confirmer le mot de passe');
    const submit = screen.getByRole('button', { name: 'Enregistrer et se connecter' });
    await userEvent.type(screen.getByLabelText('Nouveau mot de passe'), 'a new password');
    await userEvent.type(confirmation, 'another password');
    await userEvent.click(submit);
    expect(screen.getByRole('alert').textContent).toContain('différents');

    await userEvent.clear(confirmation);
    await userEvent.type(confirmation, 'a new password');
    await userEvent.click(submit);
    expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeDefined();
    expect(sentBody('POST /api/auth/reset-password')).toEqual({
      token: 'secret',
      newPassword: 'a new password',
    });
    expect(sentBody('POST /api/auth/sign-in/email')).toEqual({
      email: 'camille@example.org',
      password: 'a new password',
    });
  });

  it('explains that a link no longer works', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['POST /api/password-resets/check'] = refuse(404, 'INVALID_TOKEN');
    renderApp('/nouveau-mot-de-passe#used');
    expect(await screen.findByText(/n’est plus valable/)).toBeDefined();
  });

  it('asks to sign out before using a link', async () => {
    renderApp('/nouveau-mot-de-passe#secret');
    expect(await screen.findByRole('heading', { name: 'Déjà connecté' })).toBeDefined();
  });
});

describe('e-mails', () => {
  const done = () => new Response(null, { status: 204 });
  const confirmed = {
    ...signedIn,
    user: { ...signedIn.user, emailVerified: true },
  };
  const status = {
    host: 'smtp.example.org',
    port: 587,
    security: 'starttls',
    user: null,
    from: 'smi@example.org',
    publicUrl: 'https://smi.example.org',
  };

  beforeEach(() => {
    answers['GET /api/sign-in-options'] = () =>
      Response.json({ ...signInOptions, emailEnabled: true });
    answers['GET /api/admin/email'] = () => Response.json(status);
  });

  it('asks for a link when the password is forgotten', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['POST /api/auth/request-password-reset'] = success;
    renderApp();
    await userEvent.click(await screen.findByRole('link', { name: 'Mot de passe oublié ?' }));
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'camille@example.org');
    await userEvent.click(screen.getByRole('button', { name: 'Recevoir un lien' }));
    expect(await screen.findByText(/Si un compte utilise cette adresse/)).toBeDefined();
    expect(sentBody('POST /api/auth/request-password-reset')).toEqual({
      email: 'camille@example.org',
    });
  });

  it('sends back to the administrator when no e-mail can be sent', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['GET /api/sign-in-options'] = () => Response.json(signInOptions);
    renderApp();
    expect(await screen.findByText(/Demandez un lien de réinitialisation/)).toBeDefined();
    cleanup();
    renderApp('/mot-de-passe-oublie');
    expect(await screen.findByText(/Demandez un lien de réinitialisation/)).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Recevoir un lien' })).toBeNull();
  });

  it('reminds to confirm the address, only when it is useful', async () => {
    const name = 'Recevoir un lien';
    answers['POST /api/auth/send-verification-email'] = refuse(502, 'EMAIL_NOT_SENT');
    renderApp();
    await userEvent.click(await screen.findByRole('button', { name }));
    expect((await screen.findByRole('alert')).textContent).toContain('n’a pas pu être envoyé');
    answers['POST /api/auth/send-verification-email'] = success;
    await userEvent.click(screen.getByRole('button', { name }));
    expect(await screen.findByText(/Lien envoyé/)).toBeDefined();
    cleanup();

    answers['GET /api/auth/get-session'] = () => Response.json(confirmed);
    renderApp();
    expect(await screen.findByText(/à trouver$/)).toBeDefined();
    expect(screen.queryByRole('button', { name })).toBeNull();
    cleanup();

    answers['GET /api/auth/get-session'] = () => Response.json(signedIn);
    answers['GET /api/sign-in-options'] = () => Response.json(signInOptions);
    renderApp();
    expect(await screen.findByText(/à trouver$/)).toBeDefined();
    expect(screen.queryByRole('button', { name })).toBeNull();
  });

  describe('before a member confirms their address', () => {
    const member = { ...signedIn, user: { ...signedIn.user, role: 'member' } };
    const title = { level: 1, name: 'Confirmez votre adresse e-mail' };
    const button = { name: 'Recevoir un lien' };

    beforeEach(() => {
      answers['GET /api/auth/get-session'] = () => Response.json(member);
    });

    it('shows nothing of the application, and can send another link', async () => {
      answers['POST /api/auth/send-verification-email'] = success;
      renderApp('/contrats');
      expect(await screen.findByRole('heading', title)).toBeDefined();
      expect(screen.queryByRole('navigation')).toBeNull();
      await userEvent.click(screen.getByRole('button', button));
      expect(await screen.findByText(/Lien envoyé/)).toBeDefined();
      expect(fetchMock.mock.calls.map(nameOf)).not.toContain('GET /api/contracts');
    });

    it('opens the application once the link is used', async () => {
      answers['GET /api/auth/verify-email'] = () => {
        const user = { ...member.user, emailVerified: true };
        answers['GET /api/auth/get-session'] = () => Response.json({ ...member, user });
        return success();
      };
      renderApp('/confirmation#secret');
      await userEvent.click(await screen.findByRole('button', { name: 'Confirmer mon adresse' }));
      expect(await screen.findByText(/est confirmée/)).toBeDefined();
      await userEvent.click(screen.getByRole('link', { name: 'Continuer' }));
      expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeDefined();
    });

    it('corrects a mistyped address', async () => {
      const newEmail = 'dominique@example.org';
      answers['POST /api/auth/change-email'] = success;
      renderApp();
      const change = { name: 'Modifier l’adresse e-mail' };
      await userEvent.click(await screen.findByRole('button', change));
      await userEvent.type(await screen.findByLabelText('Nouvelle adresse e-mail'), newEmail);
      await userEvent.type(screen.getByLabelText('Votre mot de passe'), 'a long password');
      await userEvent.click(screen.getByRole('button', button));
      expect((await screen.findByRole('status')).textContent).toContain(newEmail);
      await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
      expect(screen.getByRole('heading', title)).toBeDefined();
    });

    it('can sign out', async () => {
      answers['POST /api/auth/sign-out'] = success;
      renderApp();
      await userEvent.click(await screen.findByRole('button', { name: 'Se déconnecter' }));
      expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeDefined();
    });

    it('can read the legal notice', async () => {
      renderApp('/mentions-legales');
      expect(await screen.findByRole('link', { name: 'Retour' })).toBeDefined();
    });

    it('asks for nothing when no e-mail can be sent', async () => {
      answers['GET /api/sign-in-options'] = () => Response.json(signInOptions);
      renderApp();
      expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeDefined();
    });
  });

  it('confirms the address from the link, once signed in', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['POST /api/auth/sign-in/email'] = () => {
      answers['GET /api/auth/get-session'] = () => Response.json(signedIn);
      return Response.json(signedIn);
    };
    renderApp('/confirmation#secret');
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'camille@example.org');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    const button = { name: 'Confirmer mon adresse' };
    answers['GET /api/auth/verify-email'] = refuse(404, 'INVALID_TOKEN');
    await userEvent.click(await screen.findByRole('button', button));
    expect((await screen.findByRole('alert')).textContent).toContain('n’est plus valable');
    answers['GET /api/auth/verify-email'] = () => {
      answers['GET /api/auth/get-session'] = () => Response.json(confirmed);
      return success();
    };
    await userEvent.click(screen.getByRole('button', button));
    expect(await screen.findByText(/est confirmée/)).toBeDefined();
    expect(fetchMock.mock.calls.some((sent) => addressOf(sent).search === '?token=secret')).toBe(
      true,
    );
  });

  it('shows the settings to the administrator, and tests them', async () => {
    answers['POST /api/admin/email/test'] = done;
    renderApp('/administration');
    expect(await screen.findByText('smtp.example.org:587')).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer un message d’essai' }));
    expect(await screen.findByText(/Message envoyé à camille@example.org/)).toBeDefined();
  });

  it('sends an invitation, and says when it did not leave', async () => {
    const email = 'dominique@example.org';
    const invitation = { id: 'a', label: '', email, createdAt: date, expiresAt: date };
    const create = (sent: string | null) => () =>
      Response.json({ invitation: { ...invitation, email: sent }, token: 'x' }, { status: 201 });
    answers['POST /api/admin/invitations'] = create(null);
    renderApp('/administration');
    const field = await screen.findByLabelText('Adresse e-mail (facultatif)');
    await userEvent.type(field, email);
    await userEvent.click(screen.getByRole('button', { name: 'Créer un lien' }));
    expect((await screen.findByRole('alert')).textContent).toContain('transmettez le lien');
    expect(screen.getByLabelText('Lien d’invitation')).toBeDefined();
    expect(sentBody('POST /api/admin/invitations')).toEqual({ label: '', email });

    answers['POST /api/admin/invitations'] = create(email);
    // The form was reset, which the simulated keyboard does not notice.
    await userEvent.clear(field);
    await userEvent.type(field, email);
    await userEvent.click(screen.getByRole('button', { name: 'Créer un lien' }));
    expect(await screen.findByText(`Invitation envoyée à ${email}.`)).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('suggests the address that received the invitation', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['POST /api/invitations/check'] = () =>
      Response.json({ email: 'dominique@example.org', expiresAt: date });
    renderApp('/invitation#secret');
    const field = await screen.findByLabelText<HTMLInputElement>('Adresse e-mail');
    expect(field.value).toBe('dominique@example.org');
  });
});

describe('second factor', () => {
  const done = () => new Response(null, { status: 204 });
  const signedOut = () => Response.json(null);
  const waiting = () => Response.json({ twoFactorRedirect: true });

  it('asks for the code after the password', async () => {
    answers['GET /api/auth/get-session'] = signedOut;
    answers['POST /api/auth/sign-in/email'] = waiting;
    renderApp();
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'camille@example.org');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    answers['POST /api/auth/two-factor/verify-totp'] = refuse(401, 'INVALID_CODE');
    await userEvent.type(await screen.findByLabelText('Code'), '123 456');
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }));
    expect((await screen.findByRole('alert')).textContent).toContain('incorrect');
    expect(sentBody('POST /api/auth/two-factor/verify-totp')).toEqual({ code: '123456' });

    answers['POST /api/auth/two-factor/verify-backup-code'] = () => {
      answers['GET /api/auth/get-session'] = () => Response.json(signedIn);
      return Response.json(signedIn);
    };
    fetchMock.mockClear();
    await userEvent.click(screen.getByRole('button', { name: 'Utiliser un code de secours' }));
    expect(screen.queryByRole('alert')).toBeNull();
    await userEvent.type(screen.getByLabelText('Code de secours'), 'abcde-12345');
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeDefined();
    expect(sentBody('POST /api/auth/two-factor/verify-backup-code')).toEqual({
      code: 'abcde-12345',
    });
  });

  it('goes back to the password when the sign-in has expired', async () => {
    answers['GET /api/auth/get-session'] = signedOut;
    answers['POST /api/auth/sign-in/email'] = waiting;
    answers['POST /api/auth/two-factor/verify-totp'] = refuse(401, 'INVALID_TWO_FACTOR_COOKIE');
    renderApp();
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'camille@example.org');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    await userEvent.type(await screen.findByLabelText('Code'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Recommencez');
    expect(screen.queryByRole('button', { name: 'Continuer' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Revenir à la connexion' }));
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeDefined();
  });

  it('asks for the code after a password reset', async () => {
    answers['GET /api/auth/get-session'] = signedOut;
    answers['POST /api/password-resets/check'] = () =>
      Response.json({ email: 'camille@example.org', expiresAt: '2026-12-23T10:00:00.000Z' });
    answers['POST /api/auth/reset-password'] = success;
    answers['POST /api/auth/sign-in/email'] = waiting;
    renderApp('/nouveau-mot-de-passe#secret');
    await userEvent.type(await screen.findByLabelText('Nouveau mot de passe'), 'a new password');
    await userEvent.type(screen.getByLabelText('Confirmer le mot de passe'), 'a new password');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer et se connecter' }));
    expect(await screen.findByLabelText('Code')).toBeDefined();
  });

  it('activates an application, then shows the backup codes once', async () => {
    const setup = {
      method: 'totp',
      totpURI: 'otpauth://totp/Suivre:camille?secret=ABCDEFGH',
      backupCodes: ['aaaaa-11111', 'bbbbb-22222'],
    };
    answers['POST /api/auth/two-factor/enable'] = refuse(403, 'INVALID_PASSWORD');
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Activer' }));
    await userEvent.type(screen.getByLabelText('Votre mot de passe'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }));
    expect((await screen.findByRole('alert')).textContent).toContain('incorrect');

    answers['POST /api/auth/two-factor/enable'] = () => Response.json(setup);
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }));
    expect((await screen.findByLabelText<HTMLInputElement>('Clé')).value).toBe('ABCDEFGH');
    expect(screen.getByTitle('QR code à scanner')).toBeDefined();
    expect(screen.queryByText('aaaaa-11111')).toBeNull();

    answers['POST /api/auth/two-factor/verify-totp'] = () => {
      answers['GET /api/account/sign-in-methods'] = () =>
        Response.json({ ...localMethods, twoFactor: { backupCodesLeft: 2 } });
      return success();
    };
    await userEvent.type(screen.getByLabelText('Code affiché par l’application'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Vérifier et activer' }));
    expect(await screen.findByText('aaaaa-11111')).toBeDefined();
    expect(sentBody('POST /api/auth/two-factor/verify-totp')).toEqual({ code: '123456' });
    await userEvent.click(screen.getByRole('button', { name: 'J’ai noté mes codes' }));
    expect(screen.queryByText('aaaaa-11111')).toBeNull();
    expect(await screen.findByText(/Codes de secours restants : 2/)).toBeDefined();
  });

  it('turns the application off with the password', async () => {
    answers['GET /api/account/sign-in-methods'] = () =>
      Response.json({ ...localMethods, twoFactor: { backupCodesLeft: 9 } });
    answers['POST /api/auth/two-factor/disable'] = () => {
      answers['GET /api/account/sign-in-methods'] = () => Response.json(localMethods);
      return success();
    };
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Désactiver' }));
    await userEvent.type(screen.getByLabelText('Votre mot de passe'), 'a long password');
    const name = 'Désactiver la double authentification';
    await userEvent.click(screen.getByRole('button', { name }));
    expect(await screen.findByRole('button', { name: 'Activer' })).toBeDefined();
    expect(sentBody('POST /api/auth/two-factor/disable')).toEqual({
      password: 'a long password',
    });
  });

  it('is reset by the administrator', async () => {
    const other = {
      ...account,
      id: '2',
      email: 'dominique@example.org',
      role: 'member',
      disabled: false,
      createdAt: '2026-12-23T10:00:00.000Z',
    };
    let hasSecondFactor = true;
    answers['GET /api/admin/accounts'] = () => Response.json([{ ...other, hasSecondFactor }]);
    answers['DELETE /api/admin/accounts/2/second-factors'] = () => {
      hasSecondFactor = false;
      return done();
    };
    renderApp('/administration');
    const menu = 'Autres actions pour dominique@example.org';
    const name = 'Réinitialiser la double authentification';
    await act(menu, name);
    await waitFor(() => {
      expect(hasSecondFactor).toBe(false);
      expect(screen.queryByRole('menu')).toBeNull();
    });
    await userEvent.click(screen.getByRole('button', { name: menu }));
    await screen.findByRole('menuitem', { name: 'Réinitialiser le mot de passe' });
    await waitFor(() => {
      expect(screen.queryByRole('menuitem', { name })).toBeNull();
    });
  });
});

describe('passkeys', () => {
  const button = { name: 'Continuer avec une passkey' };
  const bytes = new Uint8Array([1, 2, 3]).buffer;
  const request = { challenge: 'AQID' };
  const creation = {
    ...request,
    rp: { name: 'Suivre mon intermittence' },
    user: { id: 'AQID', name: 'camille', displayName: 'camille' },
    pubKeyCredParams: [],
  };
  const answer = (response: object) => ({
    id: 'credential',
    rawId: bytes,
    type: 'public-key',
    response: { clientDataJSON: bytes, ...response },
    getClientExtensionResults: () => ({}),
  });
  const credentials = { get: vi.fn(), create: vi.fn() };
  const refusal = () => Object.assign(new Error('Refused'), { name: 'NotAllowedError' });

  beforeEach(() => {
    credentials.get.mockReset();
    credentials.create.mockReset();
    vi.stubGlobal('PublicKeyCredential', vi.fn());
    Object.defineProperty(navigator, 'credentials', { value: credentials, configurable: true });
    answers['GET /api/sign-in-options'] = () =>
      Response.json({ ...signInOptions, passkeyOrigin: window.location.origin });
    answers['GET /api/auth/passkey/list-user-passkeys'] = () => Response.json([]);
  });

  it('signs in without a password', async () => {
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    answers['GET /api/auth/passkey/generate-authenticate-options'] = () => Response.json(request);
    credentials.get.mockRejectedValueOnce(refusal());
    renderApp();
    await userEvent.click(await screen.findByRole('button', button));
    expect((await screen.findByRole('alert')).textContent).toContain('annulée');

    credentials.get.mockResolvedValueOnce(answer({ authenticatorData: bytes, signature: bytes }));
    answers['POST /api/auth/passkey/verify-authentication'] = () => {
      answers['GET /api/auth/get-session'] = () => Response.json(signedIn);
      return Response.json({ session: {}, user: {} });
    };
    await userEvent.click(screen.getByRole('button', button));
    expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeDefined();
    expect(sentBody('POST /api/auth/passkey/verify-authentication')).toMatchObject({
      response: { id: 'credential', response: { signature: 'AQID' } },
    });
  });

  it.each([
    ['at another address', 'https://smi.example.org', true],
    ['without a public address', null, true],
    ['in an old browser', window.location.origin, false],
  ])('are not offered %s', async (_, passkeyOrigin, supported) => {
    if (!supported) Reflect.deleteProperty(window, 'PublicKeyCredential');
    answers['GET /api/sign-in-options'] = () =>
      Response.json({ ...signInOptions, emailEnabled: true, passkeyOrigin });
    answers['GET /api/auth/get-session'] = () => Response.json(null);
    renderApp();
    // Displayed once the options are known.
    expect(await screen.findByRole('link', { name: 'Mot de passe oublié ?' })).toBeDefined();
    expect(screen.queryByRole('button', button)).toBeNull();
  });

  it('are added, then removed', async () => {
    credentials.create.mockRejectedValueOnce(refusal());
    credentials.create.mockResolvedValueOnce(answer({ attestationObject: bytes }));
    const passkey = { id: 'a', name: 'Firefox sur Linux', createdAt: date };
    const list = (passkeys: object[]) => {
      answers['GET /api/auth/passkey/list-user-passkeys'] = () => Response.json(passkeys);
    };
    answers['GET /api/auth/passkey/generate-register-options'] = () => Response.json(creation);
    answers['POST /api/auth/passkey/verify-registration'] = () => {
      list([passkey]);
      return Response.json(passkey);
    };
    answers['POST /api/auth/passkey/delete-passkey'] = () => {
      list([]);
      return success();
    };
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une passkey' }));
    expect((await screen.findByRole('alert')).textContent).toContain('annulée');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une passkey' }));
    const remove = { name: 'Supprimer la passkey ajoutée depuis Firefox sur Linux' };
    await userEvent.click(await screen.findByRole('button', remove));
    await confirmDeletion();
    await waitFor(() => {
      expect(screen.queryByRole('button', remove)).toBeNull();
    });
    expect(sentBody('POST /api/auth/passkey/verify-registration')).toMatchObject({
      response: { id: 'credential' },
    });
    expect(sentBody('POST /api/auth/passkey/delete-passkey')).toEqual({ id: 'a' });
  });

  it('explain that they require a recent sign-in', async () => {
    answers['GET /api/auth/passkey/generate-register-options'] = refuse(403, 'SESSION_NOT_FRESH');
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une passkey' }));
    expect((await screen.findByRole('alert')).textContent).toContain('moins de 24 heures');
  });
});

describe('dashboard', () => {
  // Around the first day of a month, the monthly caps would leave out hours of these examples.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 5, 15, 12) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const dayFromNow = (count: number) => {
    const day = new Date();
    day.setDate(day.getDate() + count);
    return toCivilDate(day);
  };
  const cachets = (id: string, day: string, count: number) => ({
    id,
    employerId: 'a',
    label: '',
    annexe: '10',
    status: 'signed',
    startDate: day,
    endDate: day,
    createdAt: date,
    paidOn: null,
    entries: Array.from({ length: count }, (_, index) => ({
      id: `${id}${String(index)}`,
      date: day,
      basis: 'day',
      hours: null,
      rehearsal: false,
      grossCents: null,
    })),
  });
  const figure = (name: string) =>
    screen.getByText(name, { selector: 'dt' }).nextElementSibling?.textContent.replace(/\s/g, ' ');

  it('invites to enter the rights when there is nothing', async () => {
    renderApp();
    expect(await screen.findByText(/^Aucun droit saisi/)).toBeDefined();
    expect(figure('Faites')).toBe('0 h');
    expect(figure('Manquantes')).toBe('507 h');
    expect(screen.getByRole('link', { name: /^Saisir votre droit/ })).toBeDefined();
    expect(screen.getByText(/titre indicatif, non validé/)).toBeDefined();
    expect(screen.queryByRole('link', { name: 'Voir le détail du calcul' })).toBeNull();
    expect(screen.queryByText(/prochaine année/i)).toBeNull();
    expect(screen.queryByText('Heures par mois')).toBeNull();
    expect(screen.getByText('Aucune date prévue.')).toBeDefined();
    expect(screen.queryByText(/À un rythme régulier/)).toBeNull();
    expect(document.querySelector('[data-slot=elapsed-marker]')).toBeNull();
  });

  it('separates the hours done, planned and missing, with their detail', async () => {
    answers['GET /api/entitlements'] = () =>
      Response.json([
        {
          id: 'r',
          annexe: '10',
          contractEndDate: dayFromNow(-265),
          anniversaryDate: dayFromNow(100),
          dailyAllowanceCents: null,
          paidLeaveWaitingDays: null,
          salaryWaitingDays: null,
          remainingDays: null,
          remainingOn: null,
        },
      ]);
    answers['GET /api/contracts'] = () =>
      Response.json([cachets('b', dayFromNow(60), 1), cachets('a', dayFromNow(-60), 2)]);
    renderApp();
    expect(await screen.findByText(/dans 100 jours/)).toBeDefined();
    expect(figure('Faites')).toBe('24 h');
    expect(figure('Prévues')).toBe('12 h');
    expect(figure('Manquantes')).toBe('471 h');
    expect(screen.queryByText('En attente de signature')).toBeNull();
    expect(screen.getByText(/^72 % de la période/).textContent).toContain('264 jours sur 365');
    expect(document.querySelector('[data-slot=elapsed-marker]')).not.toBeNull();
    expect(screen.getByRole('heading', { name: /^Encore 471\sh à trouver$/ })).toBeDefined();
    expect(screen.getByText('Selon les dates faites et prévues')).toBeDefined();
    const annexe = within(screen.getByRole('region', { name: 'Prochaine année en annexe 10' }));
    expect(annexe.getByText(/^36\sh$/)).toBeDefined();
    expect(annexe.getByText('Provisoire')).toBeDefined();
    const months = within(screen.getByRole('list', { name: 'Heures par mois' }));
    expect(months.getByText(/ : 24\sh faites, 0\sh prévues$/)).toBeDefined();
    expect(months.getByText(/ : 0\sh faites, 12\sh prévues$/)).toBeDefined();
    // Only the months that have contracts lead to the list.
    const month = dayFromNow(60).slice(0, 7);
    const links = months.getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links[1]?.getAttribute('href')).toMatch(
      new RegExp(`^/contrats\\?du=${month}-01&au=${month}-(28|29|30|31)$`),
    );

    expect(screen.getAllByText(/titre indicatif, non validé/)).toHaveLength(1);
    await userEvent.click(screen.getByRole('link', { name: 'Voir le détail du calcul' }));
    const drawer = within(await screen.findByRole('dialog', { name: 'Détail du calcul' }));
    const detail = within(drawer.getByRole('list', { name: 'Détail des heures' }));
    expect(detail.getAllByRole('listitem')).toHaveLength(3);
    expect(drawer.getByText(/titre indicatif, non validé/)).toBeDefined();
    await userEvent.click(drawer.getByRole('button', { name: 'Fermer' }));
    await waitForDrawerToClose();
  });

  it('lists what is to do and the next dates', async () => {
    answers['GET /api/employers'] = () =>
      Response.json([{ id: 'a', name: 'Théâtre', siret: null }]);
    const pending = { ...cachets('b', dayFromNow(60), 1), status: 'pending' };
    answers['GET /api/contracts'] = () =>
      Response.json([cachets('c', dayFromNow(70), 1), pending, cachets('a', dayFromNow(-60), 2)]);
    renderApp();
    const todo = within(await screen.findByRole('region', { name: 'À faire' }));
    const links = todo.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/contrats/droits',
      '/contrats/paiements',
      '/contrats?statut=pending',
    ]);
    expect(links[1]?.textContent).toContain('1 contrat passé, 1 employeur');
    expect(links[2]?.textContent).toContain('1 contrat à signer Théâtre');
    const upcoming = within(screen.getByRole('list', { name: 'Prochaines dates' }));
    const dates = upcoming.getAllByRole('link');
    expect(dates.map((link) => link.getAttribute('href'))).toEqual(['/contrats/b', '/contrats/c']);
    expect(dates[0]?.textContent).toContain('En attente de signature');
    expect(dates[1]?.textContent).not.toContain('En attente de signature');
    // The hours of the contract that is not signed are apart, but still counted in the total.
    expect(figure('Faites')).toBe('24 h');
    expect(figure('Prévues')).toBe('12 h');
    expect(figure('En attente de signature')).toBe('12 h');
    expect(figure('Manquantes')).toBe('459 h');
    const months = within(screen.getByRole('list', { name: 'Heures par mois' }));
    expect(months.getByText(/, 12\sh en attente de signature$/)).toBeDefined();
    expect(document.querySelectorAll('[data-slot=pending-hours]')).toHaveLength(1);
    expect(screen.getByText(/Hachurées : dates en attente de signature/)).toBeDefined();
  });

  const withTechnician = (hours: number) => () => {
    const contract = cachets('b', dayFromNow(60), 1);
    const entries = contract.entries.map((entry) => ({ ...entry, basis: 'hours', hours }));
    return Response.json([{ ...contract, annexe: '8', entries }, cachets('a', dayFromNow(-60), 1)]);
  };

  it('shows both annexes when the planned dates change it', async () => {
    answers['GET /api/contracts'] = withTechnician(20);
    renderApp();
    expect(await screen.findByText('annexe 10', { selector: 'strong' })).toBeDefined();
    expect(screen.getByText('annexe 8', { selector: 'strong' })).toBeDefined();
  });

  it('reports a tie between the annexes', async () => {
    answers['GET /api/contracts'] = withTechnician(12);
    renderApp();
    expect(await screen.findByText('égalité', { selector: 'strong' })).toBeDefined();
    expect(screen.queryByText('annexe 8', { selector: 'strong' })).toBeNull();
  });

  it('saves the progress as an image, or explains the failure', async () => {
    const image = new Blob();
    vi.mocked(drawProgress).mockRejectedValueOnce(new Error('No canvas'));
    vi.mocked(drawProgress).mockResolvedValueOnce(image);
    renderApp();
    const save = async () =>
      userEvent.click(await screen.findByRole('button', { name: 'Télécharger en image' }));
    await save();
    expect((await screen.findByRole('alert')).textContent).toContain('image');
    expect(downloadBlob).not.toHaveBeenCalled();
    await save();
    await waitFor(() => {
      expect(downloadBlob).toHaveBeenCalledWith(`progression-${dayFromNow(0)}.png`, image);
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('explains that the data cannot be read', async () => {
    answers['GET /api/entitlements'] = refuse(500, 'INTERNAL');
    renderApp();
    expect(await screen.findByRole('alert')).toBeDefined();
  });
});

describe('server status', () => {
  it('shows a working server', async () => {
    renderApp('/administration');
    expect(await screen.findByText('Vérification…')).toBeDefined();
    expect(await screen.findByText('En service')).toBeDefined();
  });

  it('shows a database failure, reported with a 503', async () => {
    answers['GET /api/health'] = () => Response.json(broken, { status: 503 });
    renderApp('/administration');
    expect(await screen.findByText('En panne')).toBeDefined();
  });

  it('shows an unreachable server, then recovers on retry', async () => {
    answers['GET /api/health'] = () => Promise.reject(new TypeError('Failed to fetch'));
    renderApp('/administration');
    expect(await screen.findByText('Injoignable')).toBeDefined();
    answers['GET /api/health'] = () => Response.json(healthy);
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('En service')).toBeDefined();
  });

  it('treats an unexpected answer as an unreachable server', async () => {
    answers['GET /api/health'] = () => new Response('Bad gateway', { status: 502 });
    renderApp('/administration');
    expect(await screen.findByText('Injoignable')).toBeDefined();
  });

  it('stays out of the home page', async () => {
    renderApp();
    expect(await screen.findByText(/à trouver$/)).toBeDefined();
    expect(screen.queryByText('État du serveur')).toBeNull();
  });
});

describe('navigation', () => {
  it('opens a page and marks its link as current', async () => {
    renderApp();
    await userEvent.click(await screen.findByRole('link', { name: 'Employeurs' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Employeurs' })).toBeDefined();
    const link = screen.getByRole('link', { name: 'Employeurs' });
    expect(link.getAttribute('aria-current')).toBe('page');
    await waitFor(() => {
      expect(document.title).toBe('Employeurs · Suivre mon intermittence');
    });
  });

  it('marks the most precise section as current', async () => {
    renderApp('/contrats/droits');
    expect((await navigationLink('Droits et absences')).getAttribute('aria-current')).toBe('page');
    expect((await navigationLink('Contrats')).getAttribute('aria-current')).toBeNull();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('keeps the section current on a page that it leads to', async () => {
    renderApp('/contrats/import');
    expect((await navigationLink('Contrats')).getAttribute('aria-current')).toBe('page');
  });

  it('shows the choice of the theme in the menu of the account', async () => {
    setThemePreference('system');
    renderApp();
    await userEvent.click(await screen.findByRole('button', { name: accountMenu }));
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Sombre' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    // Stays open, to see the result and change one's mind.
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Système' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(screen.getByText('Suit votre appareil, en mode clair actuellement.')).toBeDefined();
  });

  it('leads to every page from the menu of a phone', async () => {
    renderApp('/menu');
    expect(await screen.findByRole('heading', { level: 1, name: 'Menu' })).toBeDefined();
    const menu = within(screen.getByRole('main'));
    expect(menu.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/contrats/droits',
      '/employeurs',
      '/reglages',
      '/administration',
      '/a-propos',
    ]);
    answers['POST /api/auth/sign-out'] = success;
    await userEvent.click(menu.getByRole('button', { name: 'Se déconnecter' }));
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeDefined();

    answers['POST /api/auth/sign-in/email'] = () => Response.json(signedIn);
    await userEvent.type(screen.getByLabelText('Adresse e-mail'), account.email);
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeDefined();
  });

  it('opens the settings from the menu of the account', async () => {
    renderApp();
    await userEvent.click(await screen.findByRole('button', { name: accountMenu }));
    const menu = within(await screen.findByRole('menu'));
    expect(menu.getByText('camille@example.org')).toBeDefined();
    expect(menu.getByText('Administrateur')).toBeDefined();
    await userEvent.click(menu.getByRole('menuitem', { name: 'Réglages' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Réglages' })).toBeDefined();
    await waitFor(() => {
      expect(screen.queryByRole('menu')).toBeNull();
    });
  });

  it('tells what the application is, from the menu of the account', async () => {
    renderApp();
    await act(accountMenu, 'À propos');
    expect(await screen.findByRole('heading', { level: 1, name: 'À propos' })).toBeDefined();
    expect(screen.getByText(/seul France Travail fait foi/)).toBeDefined();
    expect(screen.getByText(/développée par Vincent Tabary/)).toBeDefined();
    expect(screen.getByRole('link', { name: 'GNU AGPL, version 3' })).toBeDefined();
    const source = screen.getByRole('link', { name: 'GitHub' });
    expect(source.getAttribute('href')).toBe('https://github.com/vtabary/suivre-mon-intermittence');
  });

  it('signs out from the menu of the account, or explains the failure', async () => {
    answers['POST /api/auth/sign-out'] = refuse(500, 'INTERNAL');
    renderApp();
    await userEvent.click(await screen.findByRole('button', { name: accountMenu }));
    const item = await screen.findByRole('menuitem', { name: 'Se déconnecter' });
    await userEvent.click(item);
    expect(await screen.findByRole('alert')).toBeDefined();
    answers['POST /api/auth/sign-out'] = success;
    await userEvent.click(item);
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeDefined();
  });

  it('explains that an address is unknown', async () => {
    renderApp('/inconnue');
    expect(await screen.findByRole('heading', { name: 'Page introuvable' })).toBeDefined();
  });
});

describe('theme', () => {
  beforeEach(() => {
    setThemePreference('system');
  });

  it('applies the chosen theme and remembers it', async () => {
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('radio', { name: 'Sombre' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('smi-theme')).toBe('dark');

    await userEvent.click(screen.getByRole('radio', { name: 'Clair' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('smi-theme')).toBe('light');
  });
});
