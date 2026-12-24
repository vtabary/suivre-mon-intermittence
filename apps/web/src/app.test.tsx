import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openWebsite } from '@/lib/navigation';
import { createQueryClient } from '@/lib/query-client';
import { setThemePreference } from '@/lib/theme';
import { routes } from '@/routes';

vi.mock('@/lib/navigation');
vi.mock(import('@simplewebauthn/browser'), async (load) => ({
  ...(await load()),
  browserSupportsWebAuthn: vi.fn(),
  startAuthentication: vi.fn(),
  startRegistration: vi.fn(),
}));

const settings = {
  openRegistration: false,
  openOidcRegistration: false,
};
const signInOptions = {
  openRegistration: false,
  oidc: null,
  emailEnabled: false,
  passkeyOrigin: null,
};
const localMethods = { password: true, oidc: null, twoFactor: null };
const signedIn = {
  status: 'signed-in',
  account: { id: '1', email: 'camille@example.org', role: 'admin', emailConfirmed: false },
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
const fetchMock = vi.fn<typeof fetch>();

const refuse = (status: number, code: string) => () => Response.json({ code }, { status });

function sentBody(request: string): unknown {
  const call = fetchMock.mock.calls.find(
    ([path, init]) => `${init?.method ?? 'GET'} ${path as string}` === request,
  );
  return JSON.parse(call?.[1]?.body as string);
}

beforeEach(() => {
  answers = {
    'GET /api/session': () => Response.json(signedIn),
    'GET /api/health': () => Response.json(healthy),
    'GET /api/account/sessions': () => Response.json([]),
    'GET /api/account/sign-in-methods': () => Response.json(localMethods),
    'GET /api/sign-in-options': () => Response.json(signInOptions),
    'GET /api/admin/settings': () => Response.json(settings),
    'GET /api/admin/oidc': () => Response.json(null),
    'GET /api/admin/email': () => Response.json(null),
    'GET /api/admin/accounts': () => Response.json([]),
    'GET /api/admin/invitations': () => Response.json([]),
  };
  vi.mocked(openWebsite).mockReset();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (path, init) => {
    const answer = answers[`${init?.method ?? 'GET'} ${path as string}`];
    if (!answer) throw new Error(`Unexpected request: ${path as string}`);
    return answer();
  });
  vi.stubGlobal('fetch', fetchMock);
});

describe('session', () => {
  it('asks to sign in, then opens the page asked for', async () => {
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
    answers['POST /api/session'] = refuse(401, 'invalid_credentials');
    renderApp('/reglages');
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'camille@example.org');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect((await screen.findByRole('alert')).textContent).toContain('incorrect');
    expect(sentBody('POST /api/session')).toEqual({
      email: 'camille@example.org',
      password: 'wrong',
    });

    answers['POST /api/session'] = () => Response.json(signedIn);
    answers['GET /api/session'] = () => Response.json(signedIn);
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Réglages' })).toBeDefined();
    expect(screen.getByText('camille@example.org (administrateur)')).toBeDefined();
  });

  it('creates the administrator on first launch', async () => {
    answers['GET /api/session'] = () => Response.json({ status: 'setup-required' });
    answers['POST /api/setup'] = () => {
      answers['GET /api/session'] = () => Response.json(signedIn);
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
    expect(sentBody('POST /api/setup')).toEqual({
      email: 'camille@example.org',
      password: 'a long password',
    });
  });

  it('returns to the sign-in form when the server ends the session', async () => {
    answers['GET /api/account/sessions'] = refuse(401, 'unauthenticated');
    renderApp('/reglages');
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeDefined();
  });

  it('signs out', async () => {
    answers['DELETE /api/session'] = () => new Response(null, { status: 204 });
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Se déconnecter' }));
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeDefined();
  });

  it('offers to retry when the server does not answer', async () => {
    answers['GET /api/session'] = () => new Response('Bad gateway', { status: 502 });
    renderApp();
    const retry = await screen.findByRole('button', { name: 'Réessayer' });
    answers['GET /api/session'] = () => Response.json(signedIn);
    await userEvent.click(retry);
    expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeDefined();
  });
});

describe('account', () => {
  it('changes the password', async () => {
    answers['PUT /api/account/password'] = () => new Response(null, { status: 204 });
    renderApp('/reglages');
    const current = await screen.findByLabelText<HTMLInputElement>('Mot de passe actuel');
    await userEvent.type(current, 'a long password');
    await userEvent.type(screen.getByLabelText('Nouveau mot de passe'), 'a new password');
    await userEvent.type(screen.getByLabelText('Confirmer le mot de passe'), 'a new password');
    await userEvent.click(screen.getByRole('button', { name: 'Changer le mot de passe' }));
    expect(await screen.findByText('Mot de passe changé.')).toBeDefined();
    expect(current.value).toBe('');
    expect(sentBody('PUT /api/account/password')).toEqual({
      currentPassword: 'a long password',
      newPassword: 'a new password',
    });
  });

  it('signs out another device', async () => {
    const date = '2026-12-23T10:00:00.000Z';
    const own = { id: 'a', current: true, userAgent: null, createdAt: date, lastSeenAt: date };
    const phone = { ...own, id: 'b', current: false, userAgent: 'Firefox Android' };
    let sessions = [own, phone];
    answers['GET /api/account/sessions'] = () => Response.json(sessions);
    answers['DELETE /api/account/sessions/b'] = () => {
      sessions = [own];
      return new Response(null, { status: 204 });
    };
    renderApp('/reglages');
    const name = 'Déconnecter Firefox sur Android';
    await userEvent.click(await screen.findByRole('button', { name }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name })).toBeNull();
    });
    expect(screen.getByText('Cet appareil')).toBeDefined();
  });

  it('explains why the password is not changed', async () => {
    answers['PUT /api/account/password'] = refuse(403, 'wrong_password');
    renderApp('/reglages');
    const current = await screen.findByLabelText<HTMLInputElement>('Mot de passe actuel');
    const confirmation = screen.getByLabelText('Confirmer le mot de passe');
    const submit = screen.getByRole('button', { name: 'Changer le mot de passe' });
    await userEvent.type(current, 'not my password');
    await userEvent.type(screen.getByLabelText('Nouveau mot de passe'), 'a new password');
    await userEvent.type(confirmation, 'another password');
    await userEvent.click(submit);
    expect(screen.getByRole('alert').textContent).toContain('différents');
    expect(fetchMock.mock.calls.some(([path]) => path === '/api/account/password')).toBe(false);

    await userEvent.clear(confirmation);
    await userEvent.type(confirmation, 'a new password');
    await userEvent.click(submit);
    expect(await screen.findByText('Le mot de passe actuel est incorrect.')).toBeDefined();
    expect(current.value).toBe('not my password');
    expect(screen.queryByText('Mot de passe changé.')).toBeNull();
  });

  it('signs out all the other devices', async () => {
    const date = '2026-12-23T10:00:00.000Z';
    const own = { id: 'a', current: true, userAgent: null, createdAt: date, lastSeenAt: date };
    let sessions = [own, { ...own, id: 'b', current: false }, { ...own, id: 'c', current: false }];
    answers['GET /api/account/sessions'] = () => Response.json(sessions);
    answers['DELETE /api/account/sessions'] = () => {
      sessions = [own];
      return new Response(null, { status: 204 });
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

  it('accepts that a device was already signed out', async () => {
    const date = '2026-12-23T10:00:00.000Z';
    const own = { id: 'a', current: true, userAgent: null, createdAt: date, lastSeenAt: date };
    let sessions = [own, { ...own, id: 'b', current: false }];
    answers['GET /api/account/sessions'] = () => Response.json(sessions);
    answers['DELETE /api/account/sessions/b'] = () => {
      sessions = [own];
      return Response.json({ code: 'not_found' }, { status: 404 });
    };
    renderApp('/reglages');
    const name = 'Déconnecter Appareil inconnu';
    await userEvent.click(await screen.findByRole('button', { name }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name })).toBeNull();
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('invitations', () => {
  const date = '2026-12-23T10:00:00.000Z';
  const pending = { id: 'a', label: 'Camille', email: null, createdAt: date, expiresAt: date };
  const member = { status: 'signed-in', account: { ...signedIn.account, role: 'member' } };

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
    await user.click(await screen.findByRole('link', { name: 'Administration' }));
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
    answers['GET /api/session'] = () => Response.json(member);
    renderApp('/administration');
    expect(await screen.findByRole('heading', { name: 'Page introuvable' })).toBeDefined();
    expect(screen.queryByRole('link', { name: 'Administration' })).toBeNull();
  });

  it('creates an account from a link', async () => {
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
    answers['POST /api/invitations/check'] = () => Response.json({ email: null, expiresAt: date });
    answers['POST /api/accounts'] = refuse(409, 'email_taken');
    renderApp('/invitation#secret');
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'camille@example.org');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'a long password');
    await userEvent.type(screen.getByLabelText('Confirmer le mot de passe'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Créer le compte' }));
    expect((await screen.findByRole('alert')).textContent).toContain('déjà cette adresse');
    expect(sentBody('POST /api/invitations/check')).toEqual({ token: 'secret' });
    expect(sentBody('POST /api/accounts')).toEqual({
      token: 'secret',
      email: 'camille@example.org',
      password: 'a long password',
    });

    answers['GET /api/session'] = () => Response.json(member);
    answers['POST /api/accounts'] = () => Response.json(member, { status: 201 });
    await userEvent.click(screen.getByRole('button', { name: 'Créer le compte' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeDefined();
  });

  it('explains that a link no longer works', async () => {
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
    answers['POST /api/invitations/check'] = refuse(404, 'invalid_invitation');
    renderApp('/invitation#used');
    expect(await screen.findByText(/n’est plus valable/)).toBeDefined();
    await userEvent.click(screen.getByRole('link', { name: 'J’ai déjà un compte' }));
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeDefined();
  });

  it('asks to sign out before using a link', async () => {
    answers['DELETE /api/session'] = () => new Response(null, { status: 204 });
    answers['POST /api/invitations/check'] = () => Response.json({ email: null, expiresAt: date });
    renderApp('/invitation#secret');
    expect(await screen.findByRole('heading', { name: 'Déjà connecté' })).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    expect(await screen.findByRole('button', { name: 'Créer le compte' })).toBeDefined();
  });
});

describe('administration', () => {
  const date = '2026-12-23T10:00:00.000Z';
  const own = { ...signedIn.account, disabled: false, hasSecondFactor: false, createdAt: date };
  const other = { ...own, id: '2', email: 'other@example.org', role: 'member' };

  it('opens and closes registration', async () => {
    let saved = settings;
    answers['GET /api/admin/settings'] = () => Response.json(saved);
    answers['PUT /api/admin/settings'] = () => {
      saved = { ...saved, openRegistration: !saved.openRegistration };
      return Response.json(saved);
    };
    renderApp('/administration');
    const control = await screen.findByRole<HTMLButtonElement>('switch', {
      name: 'Inscriptions libres',
    });
    await waitFor(() => {
      expect(control.disabled).toBe(false);
    });
    await userEvent.click(control);
    await waitFor(() => {
      expect(control.getAttribute('aria-checked')).toBe('true');
    });
    expect(sentBody('PUT /api/admin/settings')).toEqual({ ...settings, openRegistration: true });
  });

  it('leaves registration closed when the change fails', async () => {
    answers['PUT /api/admin/settings'] = () => new Response(null, { status: 500 });
    renderApp('/administration');
    const control = await screen.findByRole<HTMLButtonElement>('switch');
    await waitFor(() => {
      expect(control.disabled).toBe(false);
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
    answers['PUT /api/admin/accounts/2'] = () => {
      accounts = accounts.map((account) =>
        account.id === '2' ? { ...account, disabled: !account.disabled } : account,
      );
      return new Response(null, { status: 204 });
    };
    renderApp('/administration');
    const resetName = 'Réinitialiser le mot de passe de other@example.org';
    await userEvent.click(await screen.findByRole('button', { name: resetName }));
    const link = await screen.findByLabelText<HTMLInputElement>('Lien de réinitialisation');
    expect(link.value).toBe(`${window.location.origin}/nouveau-mot-de-passe#secret`);

    await userEvent.click(screen.getByRole('button', { name: 'Désactiver other@example.org' }));
    const enable = await screen.findByRole('button', { name: 'Réactiver other@example.org' });
    expect(sentBody('PUT /api/admin/accounts/2')).toEqual({ disabled: true });
    expect(screen.queryByLabelText('Lien de réinitialisation')).toBeNull();
    expect(screen.queryByRole('button', { name: resetName })).toBeNull();
    await userEvent.click(enable);
    expect(await screen.findByRole('button', { name: resetName })).toBeDefined();
  });

  it('offers no action on the administrator', async () => {
    answers['GET /api/admin/accounts'] = () => Response.json([own]);
    renderApp('/administration');
    expect(await screen.findByText('Administrateur')).toBeDefined();
    expect(screen.queryByRole('button', { name: /camille@example.org/ })).toBeNull();
  });
});

describe('open registration', () => {
  beforeEach(() => {
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
  });

  it('creates an account from the sign-in form', async () => {
    answers['GET /api/sign-in-options'] = () =>
      Response.json({ ...signInOptions, openRegistration: true });
    answers['POST /api/accounts'] = () => {
      answers['GET /api/session'] = () => Response.json(signedIn);
      return Response.json(signedIn, { status: 201 });
    };
    renderApp();
    await userEvent.click(await screen.findByRole('link', { name: 'Créer un compte' }));
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'camille@example.org');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'a long password');
    await userEvent.type(screen.getByLabelText('Confirmer le mot de passe'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Créer le compte' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeDefined();
    expect(sentBody('POST /api/accounts')).toEqual({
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
  const oidc = { label: 'Authentik' };
  const url = 'https://auth.example.org/authorize?state=1';
  const button = { name: 'Continuer avec Authentik' };

  it('signs in with the provider, next to the password', async () => {
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
    answers['GET /api/sign-in-options'] = () => Response.json({ ...signInOptions, oidc });
    answers['POST /api/oidc/sign-in'] = refuse(502, 'oidc_unavailable');
    renderApp();
    await userEvent.click(await screen.findByRole('button', button));
    expect((await screen.findByRole('alert')).textContent).toContain('ne répond pas');
    expect(screen.getByLabelText('Mot de passe')).toBeDefined();
    expect(openWebsite).not.toHaveBeenCalled();

    answers['POST /api/oidc/sign-in'] = () => Response.json({ url });
    await userEvent.click(screen.getByRole('button', button));
    await waitFor(() => {
      expect(openWebsite).toHaveBeenCalledWith(url);
    });
    expect(sentBody('POST /api/oidc/sign-in')).toEqual({});
  });

  it('still offers the password when the options are unknown', async () => {
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
    answers['GET /api/sign-in-options'] = () => new Response(null, { status: 500 });
    renderApp();
    expect(await screen.findByLabelText('Mot de passe')).toBeDefined();
  });

  it('creates an account from an invitation', async () => {
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
    answers['GET /api/sign-in-options'] = () => Response.json({ ...signInOptions, oidc });
    answers['POST /api/invitations/check'] = () =>
      Response.json({ email: null, expiresAt: '2026-12-23T10:00:00.000Z' });
    answers['POST /api/oidc/sign-in'] = () => Response.json({ url });
    renderApp('/invitation#secret');
    await userEvent.click(await screen.findByRole('button', button));
    await waitFor(() => {
      expect(openWebsite).toHaveBeenCalledWith(url);
    });
    expect(sentBody('POST /api/oidc/sign-in')).toEqual({ invitationToken: 'secret' });
  });

  it('links the account, then unlinks it', async () => {
    let linked = false;
    answers['GET /api/account/sign-in-methods'] = () =>
      Response.json({ ...localMethods, oidc: { ...oidc, linked } });
    answers['POST /api/account/oidc'] = () => Response.json({ url });
    answers['DELETE /api/account/oidc'] = () => {
      linked = false;
      return new Response(null, { status: 204 });
    };
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Lier mon compte' }));
    await waitFor(() => {
      expect(openWebsite).toHaveBeenCalledWith(url);
    });
    cleanup();

    linked = true;
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Délier mon compte' }));
    expect(await screen.findByRole('button', { name: 'Lier mon compte' })).toBeDefined();
  });

  it('does not offer to remove the only way to sign in', async () => {
    answers['GET /api/account/sign-in-methods'] = () =>
      Response.json({ ...localMethods, password: false, oidc: { ...oidc, linked: true } });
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
    const control = await screen.findByRole<HTMLButtonElement>('switch', { name });
    await waitFor(() => {
      expect(control.disabled).toBe(false);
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
    expect(screen.getAllByRole('switch')).toHaveLength(1);
  });

  it.each([
    ['registration_closed', /inscriptions sont fermées/],
    ['oidc_account_not_linked', /puis liez-le depuis les réglages/],
    ['anything', /a échoué/],
  ])('explains the failure "%s"', async (code, message) => {
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
    renderApp(`/connexion-externe#${code}`);
    expect(await screen.findByText(message)).toBeDefined();
    await userEvent.click(await screen.findByRole('link', { name: 'Revenir à la connexion' }));
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeDefined();
  });
});

describe('password reset', () => {
  const date = '2026-12-23T10:00:00.000Z';

  it('chooses a new password from a link', async () => {
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
    answers['POST /api/password-resets/check'] = () =>
      Response.json({ email: 'camille@example.org', expiresAt: date });
    answers['POST /api/password-resets'] = () => {
      answers['GET /api/session'] = () => Response.json(signedIn);
      return Response.json(signedIn);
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
    expect(sentBody('POST /api/password-resets')).toEqual({
      token: 'secret',
      password: 'a new password',
    });
  });

  it('explains that a link no longer works', async () => {
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
    answers['POST /api/password-resets/check'] = refuse(404, 'invalid_password_reset');
    renderApp('/nouveau-mot-de-passe#used');
    expect(await screen.findByText(/n’est plus valable/)).toBeDefined();
  });

  it('asks to sign out before using a link', async () => {
    renderApp('/nouveau-mot-de-passe#secret');
    expect(await screen.findByRole('heading', { name: 'Déjà connecté' })).toBeDefined();
  });
});

describe('e-mails', () => {
  const date = '2026-12-23T10:00:00.000Z';
  const done = () => new Response(null, { status: 204 });
  const confirmed = {
    ...signedIn,
    account: { ...signedIn.account, emailConfirmed: true },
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
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
    answers['POST /api/password-resets/request'] = done;
    renderApp();
    await userEvent.click(await screen.findByRole('link', { name: 'Mot de passe oublié ?' }));
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'camille@example.org');
    await userEvent.click(screen.getByRole('button', { name: 'Recevoir un lien' }));
    expect(await screen.findByText(/Si un compte utilise cette adresse/)).toBeDefined();
    expect(sentBody('POST /api/password-resets/request')).toEqual({ email: 'camille@example.org' });
  });

  it('sends back to the administrator when no e-mail can be sent', async () => {
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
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
    answers['POST /api/account/email-confirmation'] = refuse(502, 'email_not_sent');
    renderApp();
    await userEvent.click(await screen.findByRole('button', { name }));
    expect((await screen.findByRole('alert')).textContent).toContain('n’a pas pu être envoyé');
    answers['POST /api/account/email-confirmation'] = done;
    await userEvent.click(screen.getByRole('button', { name }));
    expect(await screen.findByText(/Lien envoyé/)).toBeDefined();
    cleanup();

    answers['GET /api/session'] = () => Response.json(confirmed);
    renderApp();
    expect(await screen.findByText('En service')).toBeDefined();
    expect(screen.queryByRole('button', { name })).toBeNull();
    cleanup();

    answers['GET /api/session'] = () => Response.json(signedIn);
    answers['GET /api/sign-in-options'] = () => Response.json(signInOptions);
    renderApp();
    expect(await screen.findByText('En service')).toBeDefined();
    expect(screen.queryByRole('button', { name })).toBeNull();
  });

  it('confirms the address from the link, once signed in', async () => {
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
    answers['POST /api/session'] = () => {
      answers['GET /api/session'] = () => Response.json(signedIn);
      return Response.json(signedIn);
    };
    renderApp('/confirmation#secret');
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'camille@example.org');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    const button = { name: 'Confirmer mon adresse' };
    answers['PUT /api/account/email-confirmation'] = refuse(404, 'invalid_email_confirmation');
    await userEvent.click(await screen.findByRole('button', button));
    expect((await screen.findByRole('alert')).textContent).toContain('n’est plus valable');
    answers['PUT /api/account/email-confirmation'] = () => {
      answers['GET /api/session'] = () => Response.json(confirmed);
      return done();
    };
    await userEvent.click(screen.getByRole('button', button));
    expect(await screen.findByText(/est confirmée/)).toBeDefined();
    expect(sentBody('PUT /api/account/email-confirmation')).toEqual({ token: 'secret' });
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
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
    answers['POST /api/invitations/check'] = () =>
      Response.json({ email: 'dominique@example.org', expiresAt: date });
    renderApp('/invitation#secret');
    const field = await screen.findByLabelText<HTMLInputElement>('Adresse e-mail');
    expect(field.value).toBe('dominique@example.org');
  });
});

describe('second factor', () => {
  const done = () => new Response(null, { status: 204 });
  const signedOut = () => Response.json({ status: 'signed-out' });
  const waiting = () => Response.json({ status: 'two-factor-required' });

  it('asks for the code after the password', async () => {
    answers['GET /api/session'] = signedOut;
    answers['POST /api/session'] = () => {
      answers['GET /api/session'] = waiting;
      return waiting();
    };
    renderApp();
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), 'camille@example.org');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    answers['POST /api/session/two-factor'] = refuse(401, 'invalid_code');
    await userEvent.type(await screen.findByLabelText('Code'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }));
    expect((await screen.findByRole('alert')).textContent).toContain('incorrect');
    expect(sentBody('POST /api/session/two-factor')).toEqual({ kind: 'app', code: '123456' });

    answers['POST /api/session/two-factor'] = () => {
      answers['GET /api/session'] = () => Response.json(signedIn);
      return Response.json(signedIn);
    };
    fetchMock.mockClear();
    await userEvent.click(screen.getByRole('button', { name: 'Utiliser un code de secours' }));
    expect(screen.queryByRole('alert')).toBeNull();
    await userEvent.type(screen.getByLabelText('Code de secours'), 'abcde-12345');
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeDefined();
    expect(sentBody('POST /api/session/two-factor')).toEqual({
      kind: 'backup',
      code: 'abcde-12345',
    });
  });

  it('goes back to the password when the sign-in has expired', async () => {
    answers['GET /api/session'] = waiting;
    answers['POST /api/session/two-factor'] = refuse(401, 'two_factor_expired');
    answers['DELETE /api/session'] = done;
    renderApp();
    await userEvent.type(await screen.findByLabelText('Code'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Recommencez');
    expect(screen.queryByRole('button', { name: 'Continuer' })).toBeNull();
    answers['GET /api/session'] = signedOut;
    await userEvent.click(screen.getByRole('button', { name: 'Revenir à la connexion' }));
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeDefined();
  });

  it('asks for the code after a password reset', async () => {
    answers['GET /api/session'] = signedOut;
    answers['POST /api/password-resets/check'] = () =>
      Response.json({ email: 'camille@example.org', expiresAt: '2026-12-23T10:00:00.000Z' });
    answers['POST /api/password-resets'] = () => {
      answers['GET /api/session'] = waiting;
      return waiting();
    };
    renderApp('/nouveau-mot-de-passe#secret');
    await userEvent.type(await screen.findByLabelText('Nouveau mot de passe'), 'a new password');
    await userEvent.type(screen.getByLabelText('Confirmer le mot de passe'), 'a new password');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer et se connecter' }));
    expect(await screen.findByLabelText('Code')).toBeDefined();
  });

  it('activates an application, then shows the backup codes once', async () => {
    const setup = {
      uri: 'otpauth://totp/Suivre:camille?secret=ABCDEFGH',
      key: 'ABCDEFGH',
      backupCodes: ['aaaaa-11111', 'bbbbb-22222'],
    };
    answers['POST /api/account/two-factor'] = refuse(403, 'wrong_password');
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Activer' }));
    await userEvent.type(screen.getByLabelText('Votre mot de passe'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }));
    expect((await screen.findByRole('alert')).textContent).toContain('incorrect');

    answers['POST /api/account/two-factor'] = () => Response.json(setup, { status: 201 });
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }));
    expect((await screen.findByLabelText<HTMLInputElement>('Clé')).value).toBe(setup.key);
    expect(screen.getByTitle('QR code à scanner')).toBeDefined();
    expect(screen.queryByText('aaaaa-11111')).toBeNull();

    answers['PUT /api/account/two-factor'] = () => {
      answers['GET /api/account/sign-in-methods'] = () =>
        Response.json({ ...localMethods, twoFactor: { backupCodesLeft: 2 } });
      return done();
    };
    await userEvent.type(screen.getByLabelText('Code affiché par l’application'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Vérifier et activer' }));
    expect(await screen.findByText('aaaaa-11111')).toBeDefined();
    expect(sentBody('PUT /api/account/two-factor')).toEqual({ code: '123456' });
    await userEvent.click(screen.getByRole('button', { name: 'J’ai noté mes codes' }));
    expect(screen.queryByText('aaaaa-11111')).toBeNull();
    expect(await screen.findByText(/Codes de secours restants : 2/)).toBeDefined();
  });

  it('turns the application off with the password', async () => {
    answers['GET /api/account/sign-in-methods'] = () =>
      Response.json({ ...localMethods, twoFactor: { backupCodesLeft: 9 } });
    answers['POST /api/account/two-factor/disable'] = () => {
      answers['GET /api/account/sign-in-methods'] = () => Response.json(localMethods);
      return done();
    };
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Désactiver' }));
    await userEvent.type(screen.getByLabelText('Votre mot de passe'), 'a long password');
    const name = 'Désactiver la double authentification';
    await userEvent.click(screen.getByRole('button', { name }));
    expect(await screen.findByRole('button', { name: 'Activer' })).toBeDefined();
    expect(sentBody('POST /api/account/two-factor/disable')).toEqual({
      password: 'a long password',
    });
  });

  it('is reset by the administrator', async () => {
    const account = {
      ...signedIn.account,
      id: '2',
      email: 'dominique@example.org',
      role: 'member',
      disabled: false,
      createdAt: '2026-12-23T10:00:00.000Z',
    };
    let hasSecondFactor = true;
    answers['GET /api/admin/accounts'] = () => Response.json([{ ...account, hasSecondFactor }]);
    answers['DELETE /api/admin/accounts/2/second-factors'] = () => {
      hasSecondFactor = false;
      return done();
    };
    renderApp('/administration');
    const name = 'Réinitialiser la double authentification de dominique@example.org';
    await userEvent.click(await screen.findByRole('button', { name }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name })).toBeNull();
    });
  });
});

describe('passkeys', () => {
  const button = { name: 'Continuer avec une passkey' };
  const options = { challenge: 'challenge' };
  const credential = { id: 'credential' };

  beforeEach(() => {
    vi.mocked(browserSupportsWebAuthn).mockReturnValue(true);
    vi.mocked(startAuthentication).mockReset();
    vi.mocked(startRegistration).mockReset();
    answers['GET /api/sign-in-options'] = () =>
      Response.json({ ...signInOptions, passkeyOrigin: window.location.origin });
    answers['GET /api/account/passkeys'] = () => Response.json([]);
  });

  it('signs in without a password', async () => {
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
    answers['POST /api/passkeys/sign-in/options'] = () => Response.json(options);
    vi.mocked(startAuthentication).mockRejectedValueOnce(
      Object.assign(new Error('Refused'), { name: 'NotAllowedError' }),
    );
    renderApp();
    await userEvent.click(await screen.findByRole('button', button));
    expect((await screen.findByRole('alert')).textContent).toContain('annulée');

    vi.mocked(startAuthentication).mockResolvedValueOnce(credential as never);
    answers['POST /api/passkeys/sign-in'] = () => {
      answers['GET /api/session'] = () => Response.json(signedIn);
      return Response.json(signedIn);
    };
    await userEvent.click(screen.getByRole('button', button));
    expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeDefined();
    expect(startAuthentication).toHaveBeenLastCalledWith({ optionsJSON: options });
    expect(sentBody('POST /api/passkeys/sign-in')).toEqual({ credential });
  });

  it.each([
    ['at another address', 'https://smi.example.org', true],
    ['without a public address', null, true],
    ['in an old browser', window.location.origin, false],
  ])('are not offered %s', async (_, passkeyOrigin, supported) => {
    vi.mocked(browserSupportsWebAuthn).mockReturnValue(supported);
    answers['GET /api/sign-in-options'] = () =>
      Response.json({ ...signInOptions, emailEnabled: true, passkeyOrigin });
    answers['GET /api/session'] = () => Response.json({ status: 'signed-out' });
    renderApp();
    // Displayed once the options are known.
    expect(await screen.findByRole('link', { name: 'Mot de passe oublié ?' })).toBeDefined();
    expect(screen.queryByRole('button', button)).toBeNull();
  });

  it('are added with the password, then removed', async () => {
    vi.mocked(startRegistration).mockResolvedValue(credential as never);
    const passkey = { id: 'a', name: 'Firefox sur Linux', createdAt: '2026-12-23T10:00:00.000Z' };
    answers['POST /api/account/passkeys/options'] = () => Response.json(options);
    answers['POST /api/account/passkeys'] = () => {
      answers['GET /api/account/passkeys'] = () => Response.json([passkey]);
      return new Response(null, { status: 204 });
    };
    answers['DELETE /api/account/passkeys/a'] = () => {
      answers['GET /api/account/passkeys'] = () => Response.json([]);
      return new Response(null, { status: 204 });
    };
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une passkey' }));
    await userEvent.type(screen.getByLabelText('Votre mot de passe'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Créer la passkey' }));
    const remove = { name: 'Supprimer la passkey ajoutée depuis Firefox sur Linux' };
    await userEvent.click(await screen.findByRole('button', remove));
    await waitFor(() => {
      expect(screen.queryByRole('button', remove)).toBeNull();
    });
    expect(sentBody('POST /api/account/passkeys/options')).toEqual({ password: 'a long password' });
    expect(sentBody('POST /api/account/passkeys')).toMatchObject({ credential });
  });

  it('do not ask for a password to an account that has none', async () => {
    answers['GET /api/account/sign-in-methods'] = () =>
      Response.json({ ...localMethods, password: false });
    answers['POST /api/account/passkeys/options'] = refuse(429, 'too_many_attempts');
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une passkey' }));
    expect(screen.queryByLabelText('Votre mot de passe')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Double authentification' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Créer la passkey' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Trop de tentatives');
    expect(sentBody('POST /api/account/passkeys/options')).toEqual({});
  });
});

describe('server status', () => {
  it('shows a working server', async () => {
    renderApp();
    expect(await screen.findByText('Vérification…')).toBeDefined();
    expect(await screen.findByText('En service')).toBeDefined();
  });

  it('shows a database failure, reported with a 503', async () => {
    answers['GET /api/health'] = () => Response.json(broken, { status: 503 });
    renderApp();
    expect(await screen.findByText('En panne')).toBeDefined();
  });

  it('shows an unreachable server, then recovers on retry', async () => {
    answers['GET /api/health'] = () => Promise.reject(new TypeError('Failed to fetch'));
    renderApp();
    expect(await screen.findByText('Injoignable')).toBeDefined();
    answers['GET /api/health'] = () => Response.json(healthy);
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('En service')).toBeDefined();
  });

  it('treats an unexpected answer as an unreachable server', async () => {
    answers['GET /api/health'] = () => new Response('Bad gateway', { status: 502 });
    renderApp();
    expect(await screen.findByText('Injoignable')).toBeDefined();
  });
});

describe('navigation', () => {
  it('opens a page and marks its link as current', async () => {
    renderApp();
    await userEvent.click(await screen.findByRole('link', { name: 'Réglages' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Réglages' })).toBeDefined();
    const link = screen.getByRole('link', { name: 'Réglages' });
    expect(link.getAttribute('aria-current')).toBe('page');
    await waitFor(() => {
      expect(document.title).toBe('Réglages · Suivre mon intermittence');
    });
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
