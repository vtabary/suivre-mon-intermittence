import { schema } from '@smi/db';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { admin, createTestServer, type TestServer } from '../test-server.ts';

let server: TestServer;

beforeEach(async () => {
  server = await createTestServer();
});
afterEach(() => server.close());

describe('protected routes', () => {
  it('closes a route that does not say it is public', async () => {
    server.app.get('/api/forgotten', () => 'secret');
    const response = await server.browser().send('GET', '/api/forgotten');
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ code: 'UNAUTHORIZED' });

    const signedIn = await server.setup();
    expect((await signedIn.send('GET', '/api/forgotten')).body).toBe('secret');
  });

  it('reserves every route under /api/admin for administrators', async () => {
    server.app.get('/api/admin/forgotten', () => 'secret');
    const administrator = await server.setup();
    expect((await administrator.send('GET', '/api/admin/forgotten')).body).toBe('secret');

    await server.database.db.update(schema.user).set({ role: 'member' });
    const response = await administrator.send('GET', '/api/admin/forgotten');
    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ code: 'FORBIDDEN' });
  });

  it.each([
    ['GET', '/api/account/sign-in-methods'],
    ['GET', '/%61pi/account/sign-in-methods'],
    ['GET', '/api/auth/list-sessions'],
    ['GET', '/%61pi/auth/list-sessions'],
    ['POST', '/api/auth/change-password'],
    ['POST', '/api/auth/admin/ban-user'],
  ] as const)('refuses %s %s without a session', async (method, url) => {
    await server.setup();
    expect((await server.browser().send(method, url)).statusCode).toBe(401);
  });

  it('refuses an unknown token', async () => {
    await server.setup();
    const browser = server.browser();
    browser.cookie = 'forged';
    expect(await browser.isSignedIn()).toBe(false);
  });

  it('forbids caches to keep the answers', async () => {
    const browser = await server.setup();
    const response = await browser.auth('/list-sessions');
    expect(response.headers['cache-control']).toBe('no-store');
  });
});

describe('routes of the library', () => {
  it.each([
    '/admin/create-user',
    '/admin/impersonate-user',
    '/admin/list-users',
    '/admin/remove-user',
    '/admin/set-role',
    '/admin/set-user-password',
    '/admin/stop-impersonating',
    '/change-email',
    '/delete-user',
    '/link-social',
    '/passkey/generate-register-options',
    '/passkey/verify-authentication',
    '/set-password',
    '/sign-in/social',
    '/two-factor/get-totp-uri',
    '/two-factor/send-otp',
    '/update-session',
    '/update-user',
  ])('does not open %s, even to the administrator', async (path) => {
    const administrator = await server.setup();
    for (const response of [await administrator.auth(path), await administrator.auth(path, {})]) {
      expect(response.statusCode).toBe(404);
    }
  });
});

describe('requests from other websites', () => {
  const signUp = { name: '', ...admin };
  it.each([
    [{ 'sec-fetch-site': 'cross-site' }],
    [{ 'sec-fetch-site': 'same-site' }],
    [{ origin: 'http://evil.example' }],
    [{ origin: 'http://localhost:8080' }],
    [{ origin: 'null' }],
  ])('refuses %o', async (headers) => {
    const response = await server.browser().auth('/sign-up/email', signUp, { headers });
    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ code: 'CROSS_ORIGIN' });
  });

  it.each([
    [{ 'sec-fetch-site': 'same-origin', origin: 'https://proxied.example' }],
    [{ origin: 'http://localhost:80' }],
    [{}],
  ])('accepts %o', async (headers) => {
    const response = await server.browser().auth('/sign-up/email', signUp, { headers });
    expect(response.statusCode).toBe(200);
  });
});
