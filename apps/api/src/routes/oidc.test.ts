import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { signInMethodsSchema, type InstanceSettings } from '@smi/schemas';
import type { InjectOptions, LightMyRequestResponse } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { oidcProviderId } from '../auth/oidc.ts';
import { startTestProvider, type Person, type TestProvider } from '../test-provider.ts';
import { admin, createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const camille: Person = { sub: '42', email: 'Camille@example.org', email_verified: true };
let provider: TestProvider;
let server: TestServer;
let administrator: TestBrowser;

beforeEach(async () => {
  provider = await startTestProvider();
  server = await createTestServer({ oidc: provider.config });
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
    captcha: false,
    ...settings,
  });

const invite = async () =>
  (await administrator.send('POST', '/api/admin/invitations', { label: '' })).json<{
    token: string;
    invitation: { id: string };
  }>();

const users = async () => server.database.db.select().from(server.tables.user);
const identities = async () =>
  (await server.database.db.select().from(server.tables.account)).filter(
    ({ providerId }) => providerId !== 'credential',
  );

const startBody = {
  callbackURL: '/',
  errorCallbackURL: '/connexion-externe',
  disableRedirect: true,
};
const startSignIn = (browser: TestBrowser, body: object = {}, options?: InjectOptions) =>
  browser.auth(
    '/sign-in/social',
    { provider: oidcProviderId(provider.config), ...startBody, ...body },
    options,
  );

/** Asks for the address of the provider, and keeps the cookie that protects the exchange. */
async function start(browser: TestBrowser, path = '/sign-in/social', body: object = {}) {
  const providerId = oidcProviderId(provider.config);
  const response = await browser.auth(path, { provider: providerId, ...startBody, ...body });
  expect(response.statusCode).toBe(200);
  const cookie = response.cookies.find(({ name }) => name === 'smi.oauth_state');
  return { url: response.json<{ url: string }>().url, state: cookie };
}

type Started = Awaited<ReturnType<typeof start>>;

/** The browser comes from another website: only the cookie of the exchange is sent. */
const comeBack = (browser: TestBrowser, { state }: Started, path: string) =>
  browser.send('GET', path, undefined, {
    cookies: state ? { 'smi.oauth_state': state.value } : {},
    headers: { 'sec-fetch-site': 'cross-site' },
  });

async function signIn(person: Person, browser = server.browser(), body: object = {}) {
  const started = await start(browser, '/sign-in/social', body);
  return comeBack(browser, started, provider.authorize(started.url, person));
}

async function link(person: Person, browser: TestBrowser) {
  const started = await start(browser, '/link-social', { callbackURL: '/reglages' });
  return comeBack(browser, started, provider.authorize(started.url, person));
}

function expectFailure(response: LightMyRequestResponse, code: string) {
  expect(response.statusCode).toBe(302);
  const location = new URL(String(response.headers.location), 'http://localhost');
  expect(location.pathname).toBe('/connexion-externe');
  expect(location.searchParams.get('error')).toBe(code);
  expect(response.cookies.some(({ name }) => name === 'smi.session_token')).toBe(false);
}

describe('registration with OpenID Connect', () => {
  it('refuses a stranger by default, even when local registration is open', async () => {
    await change({ openRegistration: true });
    expectFailure(await signIn(camille), 'REGISTRATION_CLOSED');
    expect(await users()).toHaveLength(1);
  });

  it('creates an ordinary account when it is open, then finds it again', async () => {
    await change({ openOidcRegistration: true });
    const browser = server.browser();
    const response = await signIn({ ...camille, role: 'admin', name: 'Camille' }, browser);
    expect(response.headers.location).toBe('/');
    expect(await browser.user()).toMatchObject({ email: 'camille@example.org', role: 'member' });
    expect((await browser.send('GET', '/api/admin/accounts')).statusCode).toBe(403);
    expect((await users())[1]).toMatchObject({ name: '', image: null, emailVerified: true });

    // Closing registration does not concern existing accounts, whose address can have changed.
    await change({});
    const phone = server.browser();
    await signIn({ ...camille, email: 'new@example.org' }, phone);
    expect((await phone.user())?.id).toBe((await browser.user())?.id);
    expect(await users()).toHaveLength(2);
  });

  it('does not keep the tokens of the provider', async () => {
    await change({ openOidcRegistration: true });
    await signIn(camille);
    expect(await identities()).toMatchObject([
      { accountId: '42', accessToken: null, refreshToken: null, idToken: null, scope: null },
    ]);
  });

  it('accepts an invitation, which works only once', async () => {
    const { token: invitationToken } = await invite();
    const additionalData = { invitationToken };
    const browser = server.browser();
    expect((await signIn(camille, browser, { additionalData })).headers.location).toBe('/');
    expect(await browser.isSignedIn()).toBe(true);

    const other = { sub: '43', email: 'other@example.org' };
    expectFailure(await signIn(other, server.browser(), { additionalData }), 'INVALID_INVITATION');
  });

  it('refuses an invitation revoked while the browser is at the provider', async () => {
    await change({ openOidcRegistration: true });
    const { token: invitationToken, invitation } = await invite();
    const browser = server.browser();
    const started = await start(browser, '/sign-in/social', {
      additionalData: { invitationToken },
    });
    await administrator.send('DELETE', `/api/admin/invitations/${invitation.id}`);
    const response = await comeBack(browser, started, provider.authorize(started.url, camille));
    expectFailure(response, 'INVALID_INVITATION');
    expect(await users()).toHaveLength(1);
  });

  it('does not use up the invitation of someone who already has an account', async () => {
    await change({ openOidcRegistration: true });
    await signIn(camille);
    const { token: invitationToken } = await invite();
    await signIn(camille, server.browser(), { additionalData: { invitationToken } });
    expect((await administrator.send('GET', '/api/admin/invitations')).json()).toHaveLength(1);
  });

  it('never gives access to a local account that has the same address', async () => {
    await change({ openOidcRegistration: true });
    const response = await signIn({ ...camille, email: admin.email });
    expectFailure(response, 'account_not_linked');
    expect(await identities()).toEqual([]);
  });

  it.each([
    [undefined, 'email_not_found'],
    ['not an address', 'INVALID_EMAIL'],
  ])('refuses the address "%s"', async (email, code) => {
    await change({ openOidcRegistration: true });
    const person: Person = { sub: '42', ...(email !== undefined && { email }) };
    expectFailure(await signIn(person), code);
    expect(await users()).toHaveLength(1);
  });

  it('does not create the administrator', async () => {
    const empty = await createTestServer({ oidc: provider.config });
    const browser = empty.browser();
    const started = await start(browser);
    const response = await comeBack(browser, started, provider.authorize(started.url, camille));
    expectFailure(response, 'REGISTRATION_CLOSED');
    expect(await empty.database.db.select().from(empty.tables.user)).toEqual([]);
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
    expectFailure(await comeBack(server.browser(), other, path), 'state_mismatch');
    const none = { ...started, state: undefined };
    expectFailure(await comeBack(server.browser(), none, path), 'state_mismatch');
    expect(await users()).toHaveLength(1);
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
    expectFailure(await signIn(camille), 'unable_to_get_user_info');
    expect(await users()).toHaveLength(1);
  });

  it('reports that the person gave up', async () => {
    const started = await start(server.browser());
    const state = new URL(started.url).searchParams.get('state') ?? '';
    const path = `/api/oidc/callback?error=access_denied&state=${state}`;
    expectFailure(await comeBack(server.browser(), started, path), 'access_denied');
  });

  it('refuses a disabled account', async () => {
    const browser = server.browser();
    await signIn(camille, browser);
    const id = (await users())[1]?.id ?? '';
    await administrator.auth('/admin/ban-user', { userId: id });
    expect(await browser.isSignedIn()).toBe(false);
    expectFailure(await signIn(camille), 'BANNED_USER');
  });

  it('does not recognize the same subject of another provider', async () => {
    await signIn(camille);
    const [identity] = await identities();
    await server.database.db.update(server.tables.account).set({ providerId: 'oidc-another' });
    expect(identity?.providerId).not.toBe('oidc-another');
    expectFailure(await signIn(camille), 'account_not_linked');
  });

  it('keeps the codes and the secret out of the logs', async () => {
    let logs = '';
    const stream = { write: (line: string) => (logs += line) };
    const logged = await createTestServer({
      oidc: provider.config,
      logger: { level: 'info', stream },
    });
    const browser = logged.browser();
    const started = await start(browser);
    const path = provider.authorize(started.url, camille);
    expectFailure(await comeBack(browser, started, path), 'REGISTRATION_CLOSED');
    await logged.close();
    expect(logs).toContain('/sign-in/social');
    expect(logs).toContain('REGISTRATION_CLOSED');
    const { searchParams } = new URL(path, 'http://localhost');
    for (const secret of [searchParams.get('code'), provider.config.clientSecret]) {
      expect(logs).not.toContain(secret);
    }
  });

  it('refuses to start from another website', async () => {
    const headers = { 'sec-fetch-site': 'cross-site' };
    expect((await startSignIn(server.browser(), {}, { headers })).statusCode).toBe(403);
  });

  it('only accepts the exchange through the browser, and sends back to the application', async () => {
    const idToken = { token: 'a token of the provider' };
    expect((await startSignIn(server.browser(), { idToken })).statusCode).toBe(400);
    expect(
      (await startSignIn(administrator, { callbackURL: 'https://evil.example' })).statusCode,
    ).toBe(403);
  });

  it('reserves the cookies for HTTPS behind a proxy', async () => {
    const proxied = await createTestServer({
      oidc: provider.config,
      trustedProxies: ['127.0.0.1'],
    });
    const headers = { 'x-forwarded-proto': 'https' };
    const response = await startSignIn(
      proxied.browser(),
      {},
      {
        headers,
        remoteAddress: '127.0.0.1',
      },
    );
    expect(response.cookies[0]).toMatchObject({ name: 'smi.oauth_state', secure: true });
    await proxied.close();
  });
});

describe('link with an existing account', () => {
  const linked = { accountId: expect.any(String) as string };
  const methods = async (browser: TestBrowser) =>
    signInMethodsSchema.parse((await browser.send('GET', '/api/account/sign-in-methods')).json());
  const unlink = async (browser: TestBrowser) =>
    browser.auth('/unlink-account', { accountId: (await methods(browser)).oidc?.accountId });

  it('links, signs in, then unlinks', async () => {
    expect(await methods(administrator)).toEqual({
      password: true,
      oidc: { label: 'Test', accountId: null },
      twoFactor: null,
    });
    expect((await link(camille, administrator)).headers.location).toBe('/reglages');
    expect(await methods(administrator)).toMatchObject({ oidc: linked });

    const phone = server.browser();
    await signIn(camille, phone);
    expect(await phone.user()).toMatchObject({ email: admin.email, role: 'admin' });

    expect((await unlink(administrator)).statusCode).toBe(200);
    expect(await methods(administrator)).toMatchObject({ oidc: { accountId: null } });
    expectFailure(await signIn(camille), 'REGISTRATION_CLOSED');
  });

  it('leaves the second factor to the provider', async () => {
    await link(camille, administrator);
    await server.database.db.update(server.tables.user).set({ twoFactorEnabled: true });
    const phone = server.browser();
    await signIn(camille, phone);
    expect(await phone.user()).toMatchObject({ email: admin.email });
  });

  it('refuses an identity linked to someone else', async () => {
    await change({ openOidcRegistration: true });
    await signIn(camille);
    expectFailure(await link(camille, administrator), 'account_already_linked_to_different_user');
    expect(await methods(administrator)).toMatchObject({ oidc: { accountId: null } });
  });

  it('refuses to finish a link after signing out', async () => {
    const started = await start(administrator, '/link-social');
    await administrator.auth('/sign-out', {});
    const path = provider.authorize(started.url, camille);
    expectFailure(await comeBack(administrator, started, path), 'unable_to_link_account');
    expect(await identities()).toEqual([]);
  });

  it('keeps the only way to sign in, until a password is chosen', async () => {
    await change({ openOidcRegistration: true });
    const browser = server.browser();
    await signIn(camille, browser);
    expect(await methods(browser)).toMatchObject({ password: false });
    expect((await unlink(browser)).json()).toMatchObject({ code: 'FAILED_TO_UNLINK_LAST_ACCOUNT' });
    const passwords = { currentPassword: 'anything', newPassword: 'a long password' };
    const changed = await browser.auth('/change-password', passwords);
    expect(changed.json()).toMatchObject({ code: 'CREDENTIAL_ACCOUNT_NOT_FOUND' });

    const id = (await users())[1]?.id ?? '';
    const reset = await administrator.send('POST', `/api/admin/accounts/${id}/password-reset`);
    const { token } = reset.json<{ token: string }>();
    const newPassword = 'a long password';
    await browser.auth('/reset-password', { token, newPassword });
    await browser.auth('/sign-in/email', { email: 'camille@example.org', password: newPassword });
    expect(await methods(browser)).toMatchObject({ password: true, oidc: linked });
    expect((await unlink(browser)).statusCode).toBe(200);
    expect(await browser.isSignedIn()).toBe(true);
  });

  it.each([
    ['GET', '/api/account/sign-in-methods'],
    ['POST', '/api/auth/link-social'],
    ['POST', '/api/auth/unlink-account'],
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
    // As after a restart: the provider was never reached.
    const restarted = await createTestServer({ oidc: provider.config });
    await restarted.setup();
    const response = await startSignIn(restarted.browser());
    await restarted.close();
    expect(response.json()).toMatchObject({ code: 'PROVIDER_NOT_FOUND' });
    expect((await server.browser().auth('/sign-in/email', admin)).statusCode).toBe(200);
  });

  it('does not delay a password when it accepts connections without answering', async () => {
    const silent = createServer(() => undefined);
    await new Promise<void>((resolve) => silent.listen(0, '127.0.0.1', resolve));
    const { port } = silent.address() as AddressInfo;
    const issuer = `http://127.0.0.1:${String(port)}`;
    const waiting = await createTestServer({ oidc: { ...provider.config, issuer } });
    await waiting.setup();
    const response = await waiting.browser().auth('/sign-in/email', admin);
    expect(response.statusCode).toBe(200);
    silent.closeAllConnections();
    silent.close();
    await waiting.close();
  });

  it('tells visitors how to sign in', async () => {
    const options = await server.browser().send('GET', '/api/sign-in-options');
    expect(options.json()).toEqual({
      setupRequired: false,
      openRegistration: false,
      captcha: false,
      turnstile: false,
      oidc: { label: 'Test', providerId: oidcProviderId(provider.config) },
      emailEnabled: false,
      passkeyOrigin: null,
      matomo: null,
    });
  });

  it('is empty when no provider is configured', async () => {
    const local = await createTestServer();
    const browser = await local.setup();
    expect((await browser.send('GET', '/api/sign-in-options')).json()).toMatchObject({
      oidc: null,
    });
    expect((await browser.send('GET', '/api/admin/oidc')).json()).toBeNull();
    expect((await startSignIn(browser)).statusCode).toBe(404);
    await local.close();
  });
});

describe('deletion of an account without a password', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('requires a recent sign-in instead', async () => {
    await change({ openOidcRegistration: true });
    const browser = server.browser();
    await signIn(camille, browser);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
    const refused = await browser.auth('/delete-user', {});
    expect(refused.json()).toMatchObject({ code: 'SESSION_EXPIRED' });
    expect(await users()).toHaveLength(2);

    vi.useRealTimers();
    expect((await browser.auth('/delete-user', {})).statusCode).toBe(200);
    expect(await users()).toHaveLength(1);
    expect(await identities()).toEqual([]);
  });
});
