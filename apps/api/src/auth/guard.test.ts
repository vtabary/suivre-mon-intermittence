import { schema } from '@smi/db';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { admin, createTestServer, type TestServer } from '../test-server.ts';

let server: TestServer;

beforeEach(() => {
  server = createTestServer();
});
afterEach(() => server.close());

describe('protected routes', () => {
  it('closes a route that does not say it is public', async () => {
    server.app.get('/api/forgotten', () => 'secret');
    const response = await server.browser().send('GET', '/api/forgotten');
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ code: 'unauthenticated' });

    const signedIn = await server.setup();
    expect((await signedIn.send('GET', '/api/forgotten')).body).toBe('secret');
  });

  it('reserves every route under /api/admin for administrators', async () => {
    server.app.get('/api/admin/forgotten', () => 'secret');
    const administrator = await server.setup();
    expect((await administrator.send('GET', '/api/admin/forgotten')).body).toBe('secret');

    server.database.db.update(schema.user).set({ role: 'member' }).run();
    const response = await administrator.send('GET', '/api/admin/forgotten');
    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ code: 'forbidden' });
  });

  it.each([
    ['PUT', '/api/account/password'],
    ['GET', '/api/account/sessions'],
    ['DELETE', '/api/account/sessions'],
    ['DELETE', '/api/account/sessions/any'],
    ['GET', '/%61pi/account/sessions'],
  ] as const)('refuses %s %s without a session', async (method, url) => {
    await server.setup();
    expect((await server.browser().send(method, url)).statusCode).toBe(401);
  });

  it('refuses an unknown token', async () => {
    await server.setup();
    const browser = server.browser();
    browser.cookie = 'forged';
    expect((await browser.send('GET', '/api/account/sessions')).statusCode).toBe(401);
  });

  it('forbids caches to keep the answers', async () => {
    const browser = await server.setup();
    const response = await browser.send('GET', '/api/account/sessions');
    expect(response.headers['cache-control']).toBe('no-store');
  });
});

describe('requests from other websites', () => {
  it.each([
    [{ 'sec-fetch-site': 'cross-site' }],
    [{ 'sec-fetch-site': 'same-site' }],
    [{ origin: 'http://evil.example' }],
    [{ origin: 'http://localhost:8080' }],
    [{ origin: 'null' }],
  ])('refuses %o', async (headers) => {
    const response = await server.browser().send('POST', '/api/setup', admin, { headers });
    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ code: 'cross_origin' });
  });

  it.each([
    [{ 'sec-fetch-site': 'same-origin', origin: 'https://proxied.example' }],
    [{ origin: 'http://localhost:80' }],
    [{}],
  ])('accepts %o', async (headers) => {
    const response = await server.browser().send('POST', '/api/setup', admin, { headers });
    expect(response.statusCode).toBe(201);
  });
});
