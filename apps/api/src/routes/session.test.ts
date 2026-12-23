import { schema } from '@smi/db';
import { sessionStateSchema } from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { admin, createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const day = 24 * 60 * 60 * 1000;
let server: TestServer;

beforeEach(() => {
  server = createTestServer();
});
afterEach(async () => {
  vi.useRealTimers();
  await server.close();
});

async function statusOf(browser: TestBrowser): Promise<string> {
  const response = await browser.send('GET', '/api/session');
  return sessionStateSchema.parse(response.json()).status;
}

describe('first launch', () => {
  it('creates the administrator and signs them in', async () => {
    const browser = server.browser();
    expect(await statusOf(browser)).toBe('setup-required');

    const response = await browser.send('POST', '/api/setup', {
      ...admin,
      email: 'Admin@Example.org',
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      status: 'signed-in',
      account: { email: admin.email, role: 'admin' },
    });
    expect(await statusOf(browser)).toBe('signed-in');
    expect(await statusOf(server.browser())).toBe('signed-out');
  });

  it('works only once, even with simultaneous requests', async () => {
    const send = () => server.browser().send('POST', '/api/setup', admin);
    const responses = await Promise.all([send(), send(), send()]);
    expect(responses.map(({ statusCode }) => statusCode).sort()).toEqual([201, 409, 409]);
    expect((await send()).json()).toMatchObject({ code: 'setup_already_done' });
    expect(server.database.db.select().from(schema.user).all()).toHaveLength(1);
  });

  it('refuses a short password without repeating it', async () => {
    const response = await server
      .browser()
      .send('POST', '/api/setup', { ...admin, password: 'tooshort' });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: 'invalid_request' });
    expect(response.body).not.toContain('tooshort');
  });

  it('stores neither the password nor the session token', async () => {
    const browser = await server.setup();
    const stored = JSON.stringify([
      server.database.db.select().from(schema.user).all(),
      server.database.db.select().from(schema.session).all(),
    ]);
    expect(browser.cookie).toMatch(/^[\w-]{43}$/);
    expect(stored).not.toContain(admin.password);
    expect(stored).not.toContain(browser.cookie);
  });
});

describe('sign-in', () => {
  beforeEach(() => server.setup());

  it('opens a session whose cookie is out of reach of scripts and other websites', async () => {
    const browser = server.browser();
    const response = await browser.send('POST', '/api/session', admin);
    expect(response.statusCode).toBe(200);
    expect(response.cookies[0]).toMatchObject({
      name: 'smi_session',
      path: '/api',
      httpOnly: true,
      sameSite: 'Strict',
      maxAge: (30 * day) / 1000,
    });
    expect(response.cookies[0]).not.toHaveProperty('secure');
    expect(await statusOf(browser)).toBe('signed-in');
  });

  it('gives the same answer for an unknown account and a wrong password', async () => {
    const wrong = await server
      .browser()
      .send('POST', '/api/session', { ...admin, password: 'wrong' });
    const unknown = await server
      .browser()
      .send('POST', '/api/session', { ...admin, email: 'nobody@example.org' });
    expect(wrong.statusCode).toBe(401);
    expect(wrong.json()).toMatchObject({ code: 'invalid_credentials' });
    expect(unknown.body).toBe(wrong.body);
    expect(wrong.cookies).toEqual([]);
  });

  it('blocks an account after 5 failures, for 15 minutes and only from that network', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const signIn = (password: string, remoteAddress = '192.0.2.1') =>
      server.browser().send('POST', '/api/session', { ...admin, password }, { remoteAddress });

    // Sent together: each one must be counted before the slow password check.
    const failures = await Promise.all(Array.from({ length: 6 }, () => signIn('wrong')));
    expect(failures.map(({ statusCode }) => statusCode).sort()).toEqual([
      401, 401, 401, 401, 401, 429,
    ]);

    const blocked = await signIn(admin.password);
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json()).toMatchObject({ code: 'too_many_attempts' });
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(890);
    expect((await signIn(admin.password, '192.0.2.2')).statusCode).toBe(200);

    vi.setSystemTime(Date.now() + 15 * 60 * 1000);
    expect((await signIn(admin.password)).statusCode).toBe(200);
  });

  it('blocks a network that tries many accounts', async () => {
    const codes = [];
    for (let index = 0; index < 31; index += 1) {
      const email = `user${String(index)}@example.org`;
      const response = await server.browser().send('POST', '/api/session', { ...admin, email });
      codes.push(response.statusCode);
    }
    expect(codes.slice(0, 30).every((code) => code === 401)).toBe(true);
    expect(codes[30]).toBe(429);
  });

  it('replaces the previous session of the same browser', async () => {
    const browser = server.browser();
    await browser.send('POST', '/api/session', admin);
    const previous = server.browser();
    previous.cookie = browser.cookie;
    await browser.send('POST', '/api/session', admin);
    expect(await statusOf(previous)).toBe('signed-out');
    expect(await statusOf(browser)).toBe('signed-in');
  });
});

describe('end of a session', () => {
  it('ends on the server when signing out', async () => {
    const browser = await server.setup();
    const copy = server.browser();
    copy.cookie = browser.cookie;
    expect((await browser.send('DELETE', '/api/session')).statusCode).toBe(204);
    expect(browser.cookie).toBeUndefined();
    expect(await statusOf(copy)).toBe('signed-out');
    expect((await browser.send('DELETE', '/api/session')).statusCode).toBe(204);
  });

  it('expires after 30 days without use, but not before', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const browser = await server.setup();

    vi.setSystemTime(Date.now() + 29 * day);
    const renewed = await browser.send('GET', '/api/session');
    expect(renewed.cookies[0]).toMatchObject({ maxAge: (30 * day) / 1000 });
    vi.setSystemTime(Date.now() + 29 * day);
    expect(await statusOf(browser)).toBe('signed-in');

    vi.setSystemTime(Date.now() + 30 * day);
    expect(await statusOf(browser)).toBe('signed-out');
    expect((await browser.send('GET', '/api/account/sessions')).statusCode).toBe(401);
  });
});

describe('behind a reverse proxy', () => {
  const headers = { 'x-forwarded-proto': 'https', 'x-forwarded-for': '203.0.113.9' };

  it.each([
    [['127.0.0.1'], true],
    [[], undefined],
  ])('trusting %o sends a secure cookie: %s', async (trustedProxies, secure) => {
    const proxied = createTestServer({ trustedProxies });
    const response = await proxied.browser().send('POST', '/api/setup', admin, { headers });
    expect(response.statusCode).toBe(201);
    expect(response.cookies[0]?.secure).toBe(secure);
    await proxied.close();
  });
});
