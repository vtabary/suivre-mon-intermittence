import { createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setAudienceAllowed, startAudience } from '@/lib/audience';
import { entitlementsPath } from '@/lib/entitlements';
import { createQueryClient } from '@/lib/query-client';
import { signInOptionsQuery } from '@/lib/session';
import { routes } from '@/routes';

const endpoint = 'https://stats.example.org/matomo.php';
const options = {
  setupRequired: false,
  openRegistration: false,
  captcha: false,
  turnstile: false,
  oidc: null,
  emailEnabled: false,
  passkeyOrigin: null,
  matomo: { endpoint, siteId: 3 },
};
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(() => Promise.resolve(new Response()));
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  setAudienceAllowed(true);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function start(path: string, matomo: typeof options.matomo | null = options.matomo) {
  const client = createQueryClient();
  vi.spyOn(client, 'query').mockResolvedValue({ ...options, matomo });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  await startAudience(router, client);
  return router;
}

const sent = () => fetchMock.mock.calls.map(([, request]) => request?.body as URLSearchParams);
const sentPages = () => sent().map((body) => body.get('url')?.replace(window.location.origin, ''));

it('sends nothing when Matomo is not configured', async () => {
  const router = await start('/', null);
  await router.navigate('/contrats');
  expect(fetchMock).not.toHaveBeenCalled();
});

it('sends nothing when the server does not answer', async () => {
  fetchMock.mockImplementation(() => Promise.reject(new Error('offline')));
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false } });
  await startAudience(createMemoryRouter(routes), client);
  expect(client.getQueryState(signInOptionsQuery.queryKey)?.status).toBe('error');
  expect(fetchMock.mock.calls.every(([url]) => url !== endpoint)).toBe(true);
});

it('sends the kind of page, without identifiers, searches, secrets or cookies', async () => {
  const router = await start('/invitation?token=secret#secret');
  await router.navigate('/contrats/12345?employeur=678');
  await router.navigate(`${entitlementsPath}/98765`);
  await router.navigate('/unknown/12345');
  expect(sentPages()).toEqual(['/invitation', '/contrats/:id', `${entitlementsPath}/:id`, '/*']);
  for (const body of sent()) expect(body.toString()).not.toMatch(/secret|12345|678|98765/);
  expect(sent()[0]?.get('idsite')).toBe('3');
  expect(fetchMock).toHaveBeenCalledWith(
    endpoint,
    expect.objectContaining({ method: 'POST', credentials: 'omit' }),
  );
});

it('counts a page once while its filters change', async () => {
  const router = await start('/contrats');
  await router.navigate('/contrats?employeur=1');
  expect(sentPages()).toEqual(['/contrats']);
});

it('stops as soon as the visitor refuses, and remembers it', async () => {
  const router = await start('/');
  setAudienceAllowed(false);
  await router.navigate('/contrats');
  expect(sentPages()).toEqual(['/']);
  await start('/');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('respects a refusal even when the browser blocks the storage', async () => {
  const blocked = () => {
    throw new Error('blocked');
  };
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, removeItem: blocked });
  const router = await start('/');
  expect(sentPages()).toEqual(['/']);
  setAudienceAllowed(false);
  await router.navigate('/contrats');
  expect(sentPages()).toEqual(['/']);
});

it.each(['doNotTrack', 'globalPrivacyControl'])('respects %s', async (signal) => {
  const value = signal === 'doNotTrack' ? '1' : true;
  Object.defineProperty(navigator, signal, { value, configurable: true });
  try {
    await start('/');
    expect(fetchMock).not.toHaveBeenCalled();
  } finally {
    Reflect.deleteProperty(navigator, signal);
  }
});

it('ignores a failure of Matomo', async () => {
  fetchMock.mockImplementation(() => Promise.reject(new Error('blocked')));
  await expect(start('/')).resolves.toBeDefined();
});
