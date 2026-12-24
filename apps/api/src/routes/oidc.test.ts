import { schema } from '@smi/db';
import { oidcRedirectSchema, type InstanceSettings } from '@smi/schemas';
import type { LightMyRequestResponse } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTestProvider, type Person, type TestProvider } from '../test-provider.ts';
import { admin, createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const camille: Person = { sub: '42', email: 'Camille@example.org', email_verified: true };
let provider: TestProvider;
let server: TestServer;
let administrator: TestBrowser;

beforeEach(async () => {
  provider = await startTestProvider();
  server = createTestServer({ oidc: provider.config });
  administrator = await server.setup();
});
afterEach(async () => {
  await server.close();
  await provider.close();
});

const change = (settings: Partial<InstanceSettings>) =>
  administrator.send('PUT', '/api/admin/settings', {
    openRegistration: false,
    openOidcRegistration: false,
    ...settings,
  });

const invite = async () =>
  (await administrator.send('POST', '/api/admin/invitations', { label: '' })).json<{
    token: string;
    invitation: { id: string };
  }>();

const users = () => server.database.db.select().from(schema.user).all();
const identities = () =>
  server.database.db
    .select()
    .from(schema.account)
    .all()
    .filter(({ providerId }) => providerId !== 'credential');

/** Asks for the address of the provider, and keeps the cookie that protects the exchange. */
async function start(browser: TestBrowser, path = '/api/oidc/sign-in', body: object = {}) {
  const response = await browser.send('POST', path, body);
  expect(response.statusCode).toBe(200);
  const cookie = response.cookies.find(({ name }) => name === 'smi.oauth_state');
  return { ...oidcRedirectSchema.parse(response.json()), state: cookie };
}

type Started = Awaited<ReturnType<typeof start>>;

/** The browser comes from another website: only the cookie of the exchange is sent. */
const comeBack = (browser: TestBrowser, { state }: Started, path: string) =>
  browser.send('GET', path, undefined, {
    cookies: state ? { 'smi.oauth_state': state.value } : {},
    headers: { 'sec-fetch-site': 'cross-site' },
  });

async function signIn(person: Person, browser = server.browser(), body: object = {}) {
  const started = await start(browser, '/api/oidc/sign-in', body);
  return comeBack(browser, started, provider.authorize(started.url, person));
}

async function link(person: Person, browser: TestBrowser) {
  const started = await start(browser, '/api/account/oidc');
  return comeBack(browser, started, provider.authorize(started.url, person));
}

const statusOf = async (browser: TestBrowser) =>
  (await browser.send('GET', '/api/session')).json<{ status: string; account?: object }>();

function expectFailure(response: LightMyRequestResponse, code: string) {
  expect(response.statusCode).toBe(302);
  expect(response.headers.location).toBe(`/connexion-externe#${code}`);
  expect(response.cookies.some(({ name }) => name === 'smi.session_token')).toBe(false);
}

describe('registration with OpenID Connect', () => {
  it('refuses a stranger by default, even when local registration is open', async () => {
    await change({ openRegistration: true });
    expectFailure(await signIn(camille), 'registration_closed');
    expect(users()).toHaveLength(1);
  });

  it('creates an ordinary account when it is open, then finds it again', async () => {
    await change({ openOidcRegistration: true });
    const browser = server.browser();
    const response = await signIn({ ...camille, role: 'admin', name: 'Camille' }, browser);
    expect(response.headers.location).toBe('/');
    expect(await statusOf(browser)).toMatchObject({
      status: 'signed-in',
      account: { email: 'camille@example.org', role: 'member' },
    });
    expect((await browser.send('GET', '/api/admin/accounts')).statusCode).toBe(403);
    expect(users()[1]).toMatchObject({ name: '', image: null, emailVerified: true });

    // Closing registration does not concern existing accounts, whose address can have changed.
    await change({});
    const phone = server.browser();
    await signIn({ ...camille, email: 'new@example.org' }, phone);
    expect(await statusOf(phone)).toEqual(await statusOf(browser));
    expect(users()).toHaveLength(2);
  });

  it('does not keep the tokens of the provider', async () => {
    await change({ openOidcRegistration: true });
    await signIn(camille);
    expect(identities()).toMatchObject([
      { accountId: '42', accessToken: null, refreshToken: null, idToken: null, scope: null },
    ]);
  });

  it('accepts an invitation, which works only once', async () => {
    const { token: invitationToken } = await invite();
    const browser = server.browser();
    expect((await signIn(camille, browser, { invitationToken })).headers.location).toBe('/');
    expect((await statusOf(browser)).status).toBe('signed-in');

    const again = await server.browser().send('POST', '/api/oidc/sign-in', { invitationToken });
    expect(again.statusCode).toBe(404);
    expect(again.json()).toMatchObject({ code: 'invalid_invitation' });
  });

  it('refuses an invitation revoked while the browser is at the provider', async () => {
    await change({ openOidcRegistration: true });
    const { token: invitationToken, invitation } = await invite();
    const browser = server.browser();
    const started = await start(browser, '/api/oidc/sign-in', { invitationToken });
    await administrator.send('DELETE', `/api/admin/invitations/${invitation.id}`);
    const response = await comeBack(browser, started, provider.authorize(started.url, camille));
    expectFailure(response, 'invalid_invitation');
    expect(users()).toHaveLength(1);
  });

  it('does not use up the invitation of someone who already has an account', async () => {
    await change({ openOidcRegistration: true });
    await signIn(camille);
    const { token: invitationToken } = await invite();
    await signIn(camille, server.browser(), { invitationToken });
    expect((await administrator.send('GET', '/api/admin/invitations')).json()).toHaveLength(1);
  });

  it('never gives access to a local account that has the same address', async () => {
    await change({ openOidcRegistration: true });
    const response = await signIn({ ...camille, email: admin.email });
    expectFailure(response, 'oidc_account_not_linked');
    expect(identities()).toEqual([]);
  });

  it.each([undefined, 'not an address'])('refuses the address "%s"', async (email) => {
    await change({ openOidcRegistration: true });
    const person: Person = { sub: '42', ...(email !== undefined && { email }) };
    expectFailure(await signIn(person), 'oidc_email_missing');
    expect(users()).toHaveLength(1);
  });

  it('does not create the administrator', async () => {
    const empty = createTestServer({ oidc: provider.config });
    const browser = empty.browser();
    const started = await start(browser);
    const response = await comeBack(browser, started, provider.authorize(started.url, camille));
    expectFailure(response, 'registration_closed');
    expect(await statusOf(browser)).toEqual({ status: 'setup-required' });
    await empty.close();
  });
});

describe('protection of the exchange', () => {
  beforeEach(() => change({ openOidcRegistration: true }));

  it('uses PKCE, a state and a nonce', async () => {
    const { url, state } = await start(server.browser());
    const { searchParams } = new URL(url);
    expect(Object.fromEntries(searchParams)).toMatchObject({
      response_type: 'code',
      redirect_uri: provider.config.redirectUri,
      code_challenge_method: 'S256',
      scope: 'openid email',
    });
    for (const name of ['state', 'nonce', 'code_challenge']) {
      expect(searchParams.get(name)?.length).toBeGreaterThan(20);
    }
    // Strict cookies are not sent when the provider sends the browser back.
    expect(state).toMatchObject({ sameSite: 'Lax', httpOnly: true, path: '/api' });
    expect(url).not.toContain(provider.config.clientSecret);
  });

  it('refuses a return that this browser did not ask for', async () => {
    const started = await start(server.browser());
    const path = provider.authorize(started.url, camille);
    const other = await start(server.browser());
    expectFailure(await comeBack(server.browser(), other, path), 'oidc_expired');
    const none = { ...started, state: undefined };
    expectFailure(await comeBack(server.browser(), none, path), 'oidc_expired');
    expect(users()).toHaveLength(1);
  });

  it.each([
    ['nonce', { claims: { nonce: 'another' } }],
    ['missing nonce', { claims: { nonce: undefined } }],
    ['signature', { forgeSignature: true }],
    ['audience', { claims: { aud: 'another client' } }],
    ['issuer', { claims: { iss: 'https://another.example.org' } }],
    ['expiration', { claims: { exp: 1 } }],
    ['missing token', { omitIdToken: true }],
  ])('refuses an invalid token: %s', async (_name, faults) => {
    Object.assign(provider.faults, faults);
    expectFailure(await signIn(camille), 'oidc_failed');
    expect(users()).toHaveLength(1);
  });

  it('reports that the person gave up', async () => {
    const started = await start(server.browser());
    const state = new URL(started.url).searchParams.get('state') ?? '';
    const path = `/api/oidc/callback?error=access_denied&state=${state}`;
    expectFailure(await comeBack(server.browser(), started, path), 'oidc_cancelled');
  });

  it('refuses a disabled account', async () => {
    const browser = server.browser();
    await signIn(camille, browser);
    const id = users()[1]?.id ?? '';
    await administrator.send('PUT', `/api/admin/accounts/${id}`, { disabled: true });
    expect((await statusOf(browser)).status).toBe('signed-out');
    expectFailure(await signIn(camille), 'account_disabled');
  });

  it('does not recognize the same subject of another provider', async () => {
    await signIn(camille);
    const [identity] = identities();
    server.database.db.update(schema.account).set({ providerId: 'oidc-another' }).run();
    expect(identity?.providerId).not.toBe('oidc-another');
    expectFailure(await signIn(camille), 'oidc_account_not_linked');
  });

  it('keeps the codes and the secret out of the logs', async () => {
    let logs = '';
    const stream = { write: (line: string) => (logs += line) };
    const logged = createTestServer({ oidc: provider.config, logger: { level: 'info', stream } });
    const browser = logged.browser();
    const started = await start(browser);
    const path = provider.authorize(started.url, camille);
    expectFailure(await comeBack(browser, started, path), 'registration_closed');
    await logged.close();
    expect(logs).toContain('/api/oidc/sign-in');
    expect(logs).toContain('registration_closed');
    const { searchParams } = new URL(path, 'http://localhost');
    for (const secret of [searchParams.get('code'), provider.config.clientSecret]) {
      expect(logs).not.toContain(secret);
    }
  });

  it('refuses to start from another website', async () => {
    const response = await server
      .browser()
      .send('POST', '/api/oidc/sign-in', {}, { headers: { 'sec-fetch-site': 'cross-site' } });
    expect(response.statusCode).toBe(403);
  });

  it('reserves the cookies for HTTPS behind a proxy', async () => {
    const proxied = createTestServer({ oidc: provider.config, trustedProxies: ['127.0.0.1'] });
    const response = await proxied
      .browser()
      .send('POST', '/api/oidc/sign-in', {}, { headers: { 'x-forwarded-proto': 'https' } });
    expect(response.cookies[0]).toMatchObject({ name: 'smi.oauth_state', secure: true });
    await proxied.close();
  });
});

describe('link with an existing account', () => {
  const methods = async (browser: TestBrowser): Promise<unknown> =>
    (await browser.send('GET', '/api/account/sign-in-methods')).json();

  it('links, signs in, then unlinks', async () => {
    expect(await methods(administrator)).toEqual({
      password: true,
      oidc: { label: 'Test', linked: false },
      twoFactor: null,
    });
    expect((await link(camille, administrator)).headers.location).toBe('/reglages');
    expect(await methods(administrator)).toMatchObject({ oidc: { linked: true } });

    const phone = server.browser();
    await signIn(camille, phone);
    expect(await statusOf(phone)).toMatchObject({ account: { email: admin.email, role: 'admin' } });

    expect((await administrator.send('DELETE', '/api/account/oidc')).statusCode).toBe(204);
    expect(await methods(administrator)).toMatchObject({ oidc: { linked: false } });
    expectFailure(await signIn(camille), 'registration_closed');
  });

  it('leaves the second factor to the provider', async () => {
    await link(camille, administrator);
    server.database.db.update(schema.user).set({ twoFactorEnabled: true }).run();
    const phone = server.browser();
    await signIn(camille, phone);
    expect(await statusOf(phone)).toMatchObject({ status: 'signed-in' });
  });

  it('refuses an identity linked to someone else', async () => {
    await change({ openOidcRegistration: true });
    await signIn(camille);
    expectFailure(await link(camille, administrator), 'oidc_already_linked');
    expect(await methods(administrator)).toMatchObject({ oidc: { linked: false } });
  });

  it('refuses to finish a link after signing out', async () => {
    const started = await start(administrator, '/api/account/oidc');
    await administrator.send('DELETE', '/api/session');
    const path = provider.authorize(started.url, camille);
    expectFailure(await comeBack(administrator, started, path), 'oidc_failed');
    expect(identities()).toEqual([]);
  });

  it('keeps the only way to sign in, until a password is chosen', async () => {
    await change({ openOidcRegistration: true });
    const browser = server.browser();
    await signIn(camille, browser);
    expect(await methods(browser)).toMatchObject({ password: false });
    const unlink = () => browser.send('DELETE', '/api/account/oidc');
    expect((await unlink()).json()).toMatchObject({ code: 'password_required' });
    const passwords = { currentPassword: 'anything', newPassword: 'a long password' };
    const changed = await browser.send('PUT', '/api/account/password', passwords);
    expect(changed.json()).toMatchObject({ code: 'password_required' });

    const id = users()[1]?.id ?? '';
    const reset = await administrator.send('POST', `/api/admin/accounts/${id}/password-reset`);
    const { token } = reset.json<{ token: string }>();
    await browser.send('POST', '/api/password-resets', { token, password: 'a long password' });
    expect(await methods(browser)).toMatchObject({ password: true, oidc: { linked: true } });
    expect((await unlink()).statusCode).toBe(204);
    expect((await statusOf(browser)).status).toBe('signed-in');
  });

  it.each([
    ['GET', '/api/account/sign-in-methods'],
    ['POST', '/api/account/oidc'],
    ['DELETE', '/api/account/oidc'],
  ] as const)('requires a session: %s %s', async (method, url) => {
    expect((await server.browser().send(method, url)).statusCode).toBe(401);
  });
});

describe('state of the provider', () => {
  it('is shown to the administrator without the secret', async () => {
    const response = await administrator.send('GET', '/api/admin/oidc');
    const { issuer, clientId, label, redirectUri } = provider.config;
    expect(response.json()).toEqual({ issuer, clientId, label, redirectUri, reachable: true });
  });

  it('does not prevent signing in with a password when it is down', async () => {
    await provider.close();
    const status = await administrator.send('GET', '/api/admin/oidc');
    expect(status.json()).toMatchObject({ reachable: false });
    const response = await server.browser().send('POST', '/api/oidc/sign-in', {});
    expect(response.statusCode).toBe(502);
    expect(response.json()).toMatchObject({ code: 'oidc_unavailable' });
    expect((await server.browser().send('POST', '/api/session', admin)).statusCode).toBe(200);
  });

  it('tells visitors how to sign in', async () => {
    const options = await server.browser().send('GET', '/api/sign-in-options');
    expect(options.json()).toEqual({
      openRegistration: false,
      oidc: { label: 'Test' },
      emailEnabled: false,
      passkeyOrigin: null,
    });
  });

  it('is empty when no provider is configured', async () => {
    const local = createTestServer();
    const browser = await local.setup();
    expect((await browser.send('GET', '/api/sign-in-options')).json()).toMatchObject({
      oidc: null,
    });
    expect((await browser.send('GET', '/api/admin/oidc')).json()).toBeNull();
    expect((await browser.send('POST', '/api/oidc/sign-in', {})).statusCode).toBe(404);
    await local.close();
  });
});
