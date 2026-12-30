import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { admin, createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const day = 24 * 60 * 60 * 1000;
let server: TestServer;

beforeEach(async () => {
  server = await createTestServer();
});
afterEach(async () => {
  vi.useRealTimers();
  await server.close();
});

const isSetupRequired = async () =>
  (await server.browser().send('GET', '/api/sign-in-options')).json<{ setupRequired: boolean }>()
    .setupRequired;
const signIn = (browser: TestBrowser, account = admin) => browser.auth('/sign-in/email', account);

describe('first launch', () => {
  it('creates the administrator and signs them in', async () => {
    const browser = server.browser();
    expect(await isSetupRequired()).toBe(true);
    expect(await browser.user()).toBeUndefined();

    await browser.signUp({ ...admin, email: 'Admin@Example.org' });
    expect(await browser.user()).toMatchObject({ email: admin.email, role: 'admin' });
    expect(await isSetupRequired()).toBe(false);
    expect(await server.browser().user()).toBeUndefined();
  });

  it('works only once, even with simultaneous requests', async () => {
    const accounts = ['a', 'b', 'c'].map((name) => ({ ...admin, email: `${name}@example.org` }));
    const responses = await Promise.all(accounts.map((one) => server.browser().signUp(one)));
    expect(responses.filter(({ statusCode }) => statusCode === 200)).toHaveLength(1);
    expect((await server.browser().signUp(admin)).json()).toMatchObject({
      code: 'REGISTRATION_CLOSED',
    });
    expect(await server.database.db.select().from(server.tables.user)).toHaveLength(1);
  });

  it('refuses a short password without repeating it', async () => {
    const response = await server.browser().signUp({ ...admin, password: 'tooshort' });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: 'PASSWORD_TOO_SHORT' });
    expect(response.body).not.toContain('tooshort');
  });

  it.each([
    [11, 400],
    [12, 200],
    [200, 200],
    [201, 400],
  ])('answers a password of %i characters with %i', async (length, statusCode) => {
    const response = await server.browser().signUp({ ...admin, password: 'x'.repeat(length) });
    expect(response.statusCode).toBe(statusCode);
  });

  it('keeps the spaces around a password', async () => {
    const account = { ...admin, password: ' a long password ' };
    await server.browser().signUp(account);
    const trimmed = { ...account, password: account.password.trim() };
    expect((await signIn(server.browser(), trimmed)).statusCode).toBe(401);
    expect((await signIn(server.browser(), account)).statusCode).toBe(200);
  });

  it('does not store the password, nor what is needed to forge a cookie', async () => {
    const browser = await server.setup();
    const stored = JSON.stringify([
      await server.database.db.select().from(server.tables.user),
      await server.database.db.select().from(server.tables.session),
    ]);
    expect(stored).not.toContain(admin.password);
    // Only the signed cookie opens a session: a copy of the database is not enough.
    const forged = server.browser();
    forged.cookie = (await server.database.db.select().from(server.tables.session))[0]?.token;
    expect(forged.cookie).toBeDefined();
    expect(await forged.user()).toBeUndefined();
    expect(browser.cookie).not.toBe(forged.cookie);
  });
});

describe('sign-in', () => {
  beforeEach(() => server.setup());

  it('opens a session whose cookie is out of reach of scripts and other websites', async () => {
    const browser = server.browser();
    const response = await signIn(browser);
    expect(response.statusCode).toBe(200);
    expect(response.cookies[0]).toMatchObject({
      name: 'smi.session_token',
      path: '/api',
      httpOnly: true,
      sameSite: 'Strict',
      maxAge: (30 * day) / 1000,
    });
    expect(response.cookies[0]).not.toHaveProperty('secure');
    expect(await browser.isSignedIn()).toBe(true);
  });

  it('gives the same answer for an unknown account and a wrong password', async () => {
    const wrong = await signIn(server.browser(), { ...admin, password: 'wrong' });
    const unknown = await signIn(server.browser(), { ...admin, email: 'nobody@example.org' });
    expect(wrong.statusCode).toBe(401);
    expect(wrong.json()).toMatchObject({ code: 'INVALID_EMAIL_OR_PASSWORD' });
    expect(unknown.body).toBe(wrong.body);
    expect(wrong.cookies).toEqual([]);
  });

  it('limits the attempts of a network', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const attempt = (password: string, remoteAddress = '2001:db8::1') =>
      server.browser().auth('/sign-in/email', { ...admin, password }, { remoteAddress });

    // Sent together: each one must be counted before the slow password check.
    const failures = await Promise.all(Array.from({ length: 4 }, () => attempt('wrong')));
    expect(failures.map(({ statusCode }) => statusCode).sort()).toEqual([401, 401, 401, 429]);

    // One device can use many addresses of its network.
    expect((await attempt(admin.password, '2001:db8::2')).statusCode).toBe(429);
    expect((await attempt(admin.password, '2001:db8:1::1')).statusCode).toBe(200);
    vi.setSystemTime(Date.now() + 10 * 1000);
    expect((await attempt(admin.password)).statusCode).toBe(200);
  });

  it('does not believe an address given by the visitor', async () => {
    const codes = [];
    for (let index = 0; index < 4; index += 1) {
      const headers = { 'x-forwarded-for': `203.0.113.${String(index)}` };
      const options = { headers, remoteAddress: '192.0.2.10' };
      codes.push((await server.browser().auth('/sign-in/email', admin, options)).statusCode);
    }
    expect(codes).toEqual([200, 200, 200, 429]);
  });

  it.each(['/sign-up/email', '/request-password-reset', '/two-factor/verify-totp'])(
    'limits the requests to %s',
    async (path) => {
      const send = () => server.browser().auth(path, admin, { remoteAddress: '192.0.2.20' });
      for (let index = 0; index < 3; index += 1) expect((await send()).statusCode).not.toBe(429);
      expect((await send()).statusCode).toBe(429);
    },
  );
});

describe('end of a session', () => {
  it('ends on the server when signing out', async () => {
    const browser = await server.setup();
    const copy = server.browser();
    copy.cookie = browser.cookie;
    expect((await browser.auth('/sign-out', {})).statusCode).toBe(200);
    expect(browser.cookie).toBeUndefined();
    expect(await copy.user()).toBeUndefined();
    expect((await browser.auth('/sign-out', {})).statusCode).toBe(200);
  });

  it('expires after 30 days without use, but not before', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const browser = await server.setup();

    vi.setSystemTime(Date.now() + 29 * day);
    const renewed = await browser.auth('/get-session');
    expect(renewed.cookies[0]).toMatchObject({ maxAge: (30 * day) / 1000 });
    vi.setSystemTime(Date.now() + 29 * day);
    expect(await browser.isSignedIn()).toBe(true);

    vi.setSystemTime(Date.now() + 30 * day + 1);
    expect(await browser.user()).toBeUndefined();
    expect(await browser.isSignedIn()).toBe(false);
  });
});

describe('behind a reverse proxy', () => {
  const headers = { 'x-forwarded-proto': 'https', 'x-forwarded-for': '203.0.113.9' };

  it.each([
    [['127.0.0.1'], true],
    [[], undefined],
  ])('trusting %o sends a secure cookie: %s', async (trustedProxies, secure) => {
    const proxied = await createTestServer({ trustedProxies });
    const response = await proxied
      .browser()
      .auth('/sign-up/email', { name: '', ...admin }, { headers, remoteAddress: '127.0.0.1' });
    expect(response.statusCode).toBe(200);
    expect(response.cookies[0]?.secure).toBe(secure);
    await proxied.close();
  });

  it.each([
    [{ trustedProxies: ['127.0.0.1'] }, 'max-age=2592000'],
    [{ trustedProxies: ['127.0.0.1'], hsts: false }, undefined],
    // The application does not know that the visitor uses HTTPS.
    [{}, undefined],
  ])('with %o, asks browsers to keep using HTTPS: %s', async (options, expected) => {
    const proxied = await createTestServer(options);
    const send = (more = {}) =>
      proxied.app.inject({ url: '/api/health', remoteAddress: '127.0.0.1', ...more });
    expect((await send({ headers })).headers['strict-transport-security']).toBe(expected);
    expect((await send()).headers).not.toHaveProperty('strict-transport-security');
    await proxied.close();
  });
});
