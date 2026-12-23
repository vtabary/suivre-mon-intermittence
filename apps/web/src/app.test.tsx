import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '@/lib/query-client';
import { setThemePreference } from '@/lib/theme';
import { routes } from '@/routes';

const signedIn = {
  status: 'signed-in',
  account: { id: '1', email: 'camille@example.org', role: 'admin' },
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
  };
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
