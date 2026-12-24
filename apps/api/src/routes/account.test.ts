import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
  await created.auth('/sign-in/email', account, { headers: { 'user-agent': userAgent } });
  return created;
}

interface ListedSession {
  token: string;
  userAgent: string;
  ipAddress: string | null;
}

const listSessions = async (from: TestBrowser) =>
  (await from.auth('/list-sessions')).json<ListedSession[]>();

const findPhone = async (from: TestBrowser) =>
  (await listSessions(from)).find(({ userAgent }) => userAgent === 'Phone');

describe('sessions of an account', () => {
  it('lists them, without the address of the device nor what opens the session', async () => {
    const phone = await signIn();
    expect(await listSessions(phone)).toHaveLength(2);
    const listed = await findPhone(phone);
    expect(listed?.ipAddress).toBeFalsy();
    const thief = server.browser();
    thief.cookie = listed?.token;
    expect(await thief.isSignedIn()).toBe(false);
  });

  it('revokes one of them', async () => {
    const phone = await signIn();
    const token = (await findPhone(browser))?.token;
    await browser.auth('/revoke-session', { token });
    expect(await phone.isSignedIn()).toBe(false);
    expect(await browser.isSignedIn()).toBe(true);
  });

  it('revokes all the others', async () => {
    const phones = [await signIn(), await signIn()];
    await browser.auth('/revoke-other-sessions', {});
    for (const phone of phones) expect(await phone.isSignedIn()).toBe(false);
    expect(await browser.isSignedIn()).toBe(true);
  });

  it('does not concern the sessions of other accounts', async () => {
    const stranger = await server.addMember(other);
    const token = (await listSessions(browser))[0]?.token;
    expect(await listSessions(stranger)).toHaveLength(1);
    await stranger.auth('/revoke-session', { token });
    await stranger.auth('/revoke-other-sessions', {});
    expect(await browser.isSignedIn()).toBe(true);
  });
});

describe('password change', () => {
  const newPassword = 'a brand new password';
  const change = (currentPassword: string, more = {}) =>
    browser.auth('/change-password', { currentPassword, newPassword, ...more });

  it('replaces the password and signs out the other devices of this account only', async () => {
    const stranger = await server.addMember(other);
    const phone = await signIn();
    // Whatever the request says.
    const response = await change(admin.password, { revokeOtherSessions: false });
    expect(response.statusCode).toBe(200);

    expect(await browser.isSignedIn()).toBe(true);
    expect(await phone.isSignedIn()).toBe(false);
    expect(await stranger.isSignedIn()).toBe(true);
    expect(await (await signIn(admin)).isSignedIn()).toBe(false);
    expect(await (await signIn({ ...admin, password: newPassword })).isSignedIn()).toBe(true);
  });

  it('requires the current password, with a limited number of attempts', async () => {
    const codes = [];
    for (let index = 0; index < 5; index += 1) codes.push((await change('wrong')).statusCode);
    expect(codes).toEqual([400, 400, 400, 400, 400]);
    expect((await change(admin.password)).statusCode).toBe(429);
    expect(await (await signIn(admin)).isSignedIn()).toBe(true);
  });

  it('applies the rules of new passwords', async () => {
    const response = await change(admin.password, { newPassword: 'short' });
    expect(response.json()).toMatchObject({ code: 'PASSWORD_TOO_SHORT' });
  });
});
