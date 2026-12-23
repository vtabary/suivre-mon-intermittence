import { schema } from '@smi/db';
import { openSessionsSchema } from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hashPassword } from '../auth/password.ts';
import { admin, createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const other = { email: 'other@example.org', password: 'another password' };
let server: TestServer;
let browser: TestBrowser;

beforeEach(async () => {
  server = createTestServer();
  browser = await server.setup();
});
afterEach(() => server.close());

async function signIn(account = admin, userAgent = 'Phone'): Promise<TestBrowser> {
  const created = server.browser();
  await created.send('POST', '/api/session', account, { headers: { 'user-agent': userAgent } });
  return created;
}

async function createOther(): Promise<void> {
  const passwordHash = await hashPassword(other.password);
  server.database.db
    .insert(schema.user)
    .values({ id: 'other', ...other, passwordHash, role: 'member', createdAt: new Date() })
    .run();
}

async function listSessions(from: TestBrowser) {
  return openSessionsSchema.parse((await from.send('GET', '/api/account/sessions')).json());
}

const isSignedIn = async (from: TestBrowser) =>
  (await from.send('GET', '/api/account/sessions')).statusCode === 200;

describe('sessions of an account', () => {
  it('lists them and tells which one is current', async () => {
    const phone = await signIn();
    const sessions = await listSessions(phone);
    expect(sessions).toHaveLength(2);
    expect(sessions.find(({ current }) => current)?.userAgent).toBe('Phone');
  });

  it('revokes one of them', async () => {
    const phone = await signIn();
    const id = (await listSessions(browser)).find(({ current }) => !current)?.id ?? '';
    expect((await browser.send('DELETE', `/api/account/sessions/${id}`)).statusCode).toBe(204);
    expect(await isSignedIn(phone)).toBe(false);
    expect(await isSignedIn(browser)).toBe(true);
    expect((await browser.send('DELETE', `/api/account/sessions/${id}`)).statusCode).toBe(404);
  });

  it('revokes all the others', async () => {
    const others = [await signIn(), await signIn()];
    expect((await browser.send('DELETE', '/api/account/sessions')).statusCode).toBe(204);
    expect(await Promise.all(others.map(isSignedIn))).toEqual([false, false]);
    expect(await isSignedIn(browser)).toBe(true);
  });

  it('never shows nor revokes those of another account', async () => {
    await createOther();
    const stranger = await signIn(other);
    const id = (await listSessions(browser))[0]?.id ?? '';
    expect(await listSessions(stranger)).toHaveLength(1);
    expect((await stranger.send('DELETE', `/api/account/sessions/${id}`)).statusCode).toBe(404);
    await stranger.send('DELETE', '/api/account/sessions');
    expect(await isSignedIn(browser)).toBe(true);
  });
});

describe('password change', () => {
  const newPassword = 'a brand new password';
  const change = (currentPassword: string, from = browser) =>
    from.send('PUT', '/api/account/password', { currentPassword, newPassword });

  it('replaces the password and signs out the other devices of this account only', async () => {
    await createOther();
    const stranger = await signIn(other);
    const phone = await signIn();
    expect((await change(admin.password)).statusCode).toBe(204);

    expect(await isSignedIn(browser)).toBe(true);
    expect(await isSignedIn(phone)).toBe(false);
    expect(await isSignedIn(stranger)).toBe(true);
    expect(await isSignedIn(await signIn(admin))).toBe(false);
    expect(await isSignedIn(await signIn({ ...admin, password: newPassword }))).toBe(true);
  });

  it('requires the current password, with a limited number of attempts', async () => {
    const codes = [];
    for (let index = 0; index < 5; index += 1) codes.push((await change('wrong')).statusCode);
    expect(codes).toEqual([403, 403, 403, 403, 403]);
    expect((await change(admin.password)).statusCode).toBe(429);
    expect(await isSignedIn(await signIn(admin))).toBe(true);
  });

  it('applies the rules of new passwords', async () => {
    const response = await browser.send('PUT', '/api/account/password', {
      currentPassword: admin.password,
      newPassword: 'short',
    });
    expect(response.statusCode).toBe(400);
  });
});
