import { schema } from '@smi/db';
import {
  createdInvitationSchema,
  createdPasswordResetSchema,
  managedAccountsSchema,
} from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { passwordResetLifetime } from '../repositories/password-resets.ts';
import { admin, createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const guest = { email: 'guest@example.org', password: 'another password' };
const newPassword = 'a brand new password';
let server: TestServer;
let browser: TestBrowser;
let member: TestBrowser;
let memberId: string;
let adminId: string;

const list = async () =>
  managedAccountsSchema.parse((await browser.send('GET', '/api/admin/accounts')).json());

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  server = createTestServer();
  browser = await server.setup();
  vi.setSystemTime(Date.now() + 1000);
  const invitation = await browser.send('POST', '/api/admin/invitations', { label: '' });
  const { token } = createdInvitationSchema.parse(invitation.json());
  member = server.browser();
  await member.send('POST', '/api/accounts', { token, ...guest });
  const accounts = await list();
  adminId = accounts[0]?.id ?? '';
  memberId = accounts[1]?.id ?? '';
});
afterEach(async () => {
  vi.useRealTimers();
  await server.close();
});

const setDisabled = (disabled: boolean, id = memberId) =>
  browser.send('PUT', `/api/admin/accounts/${id}`, { disabled });

async function createLink(): Promise<string> {
  const response = await browser.send('POST', `/api/admin/accounts/${memberId}/password-reset`);
  expect(response.statusCode).toBe(201);
  return createdPasswordResetSchema.parse(response.json()).token;
}

const check = (token: string) =>
  server.browser().send('POST', '/api/password-resets/check', { token });

const reset = (token: string, password = newPassword, from = server.browser()) =>
  from.send('POST', '/api/password-resets', { token, password });

const signIn = (account = guest) => server.browser().send('POST', '/api/session', account);

const isSignedIn = async (from: TestBrowser) =>
  (await from.send('GET', '/api/account/sessions')).statusCode === 200;

async function expectInvalid(token: string) {
  for (const response of [await check(token), await reset(token)]) {
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ code: 'invalid_password_reset' });
  }
}

it('refuses every action of the administrator to visitors and other accounts', async () => {
  for (const [from, status, code] of [
    [server.browser(), 401, 'unauthenticated'],
    [member, 403, 'forbidden'],
  ] as const) {
    for (const response of [
      await from.send('GET', '/api/admin/settings'),
      await from.send('PUT', '/api/admin/settings', { openRegistration: true }),
      await from.send('GET', '/api/admin/accounts'),
      await from.send('PUT', `/api/admin/accounts/${memberId}`, { disabled: true }),
      await from.send('POST', `/api/admin/accounts/${memberId}/password-reset`),
    ]) {
      expect(response.statusCode).toBe(status);
      expect(response.json()).toMatchObject({ code });
    }
  }
  expect(await isSignedIn(member)).toBe(true);
  expect(server.database.db.select().from(schema.passwordReset).all()).toEqual([]);
  expect(server.database.db.select().from(schema.instanceSetting).all()).toEqual([]);
});

it('lists the accounts without anything secret', async () => {
  const response = await browser.send('GET', '/api/admin/accounts');
  expect(response.json()).toEqual([
    expect.objectContaining({ email: admin.email, role: 'admin', disabled: false }),
    expect.objectContaining({ email: guest.email, role: 'member', disabled: false }),
  ]);
  expect(response.body).not.toContain('argon2');
});

describe('disabled account', () => {
  it('is signed out at once and cannot sign in until it is enabled again', async () => {
    expect((await setDisabled(true)).statusCode).toBe(204);
    expect((await list())[1]?.disabled).toBe(true);
    expect(await isSignedIn(member)).toBe(false);
    const refused = await signIn();
    expect(refused.statusCode).toBe(403);
    expect(refused.json()).toMatchObject({ code: 'account_disabled' });
    expect(refused.cookies).toEqual([]);

    expect((await setDisabled(false)).statusCode).toBe(204);
    expect(await isSignedIn(member)).toBe(false);
    expect((await signIn()).statusCode).toBe(200);
  });

  it('is not revealed to someone who does not know the password', async () => {
    await setDisabled(true);
    const response = await signIn({ ...guest, password: 'wrong' });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ code: 'invalid_credentials' });
  });

  it('stays closed when it is disabled during a sign-in', async () => {
    const pending = signIn();
    await setDisabled(true);
    expect((await pending).statusCode).toBe(403);
  });

  it('cannot use a session that would remain', async () => {
    server.database.db.update(schema.user).set({ disabled: true }).run();
    expect(await isSignedIn(member)).toBe(false);
  });

  it('loses its password reset link and cannot get another one', async () => {
    const token = await createLink();
    await setDisabled(true);
    await expectInvalid(token);
    const response = await browser.send('POST', `/api/admin/accounts/${memberId}/password-reset`);
    expect(response.statusCode).toBe(409);
    await setDisabled(false);
    await expectInvalid(token);
  });
});

it('protects the administrator, and reports unknown accounts', async () => {
  for (const [id, status, code] of [
    [adminId, 409, 'administrator_account'],
    ['unknown', 404, 'not_found'],
  ] as const) {
    for (const response of [
      await setDisabled(true, id),
      await browser.send('POST', `/api/admin/accounts/${id}/password-reset`),
    ]) {
      expect(response.statusCode).toBe(status);
      expect(response.json()).toMatchObject({ code });
    }
  }
  expect(await isSignedIn(browser)).toBe(true);
});

describe('password reset', () => {
  it('replaces the password, signs out the other devices and opens a session', async () => {
    const token = await createLink();
    expect((await check(token)).json()).toMatchObject({ email: guest.email });
    expect(await isSignedIn(member)).toBe(true);
    const stored = server.database.db.select().from(schema.passwordReset).all();
    expect(JSON.stringify(stored)).not.toContain(token);

    const phone = server.browser();
    const response = await reset(token, newPassword, phone);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ account: { id: memberId, role: 'member' } });
    expect(await isSignedIn(phone)).toBe(true);
    expect(await isSignedIn(member)).toBe(false);
    expect(await isSignedIn(browser)).toBe(true);
    expect((await signIn()).statusCode).toBe(401);
    expect((await signIn({ ...guest, password: newPassword })).statusCode).toBe(200);
  });

  it('works only once, even with simultaneous requests', async () => {
    const token = await createLink();
    const responses = await Promise.all([reset(token), reset(token), reset(token)]);
    expect(responses.map(({ statusCode }) => statusCode).sort()).toEqual([200, 404, 404]);
    await expectInvalid(token);
  });

  it('refuses a link that was replaced by a newer one', async () => {
    const token = await createLink();
    const newer = await createLink();
    await expectInvalid(token);
    expect((await reset(newer)).statusCode).toBe(200);
  });

  it('refuses an expired link', async () => {
    const token = await createLink();
    vi.setSystemTime(Date.now() + passwordResetLifetime - 1);
    expect((await check(token)).statusCode).toBe(200);
    vi.setSystemTime(Date.now() + 1);
    await expectInvalid(token);
  });

  it('cancels the link when the password is changed in the meantime', async () => {
    const token = await createLink();
    const body = { currentPassword: guest.password, newPassword };
    expect((await member.send('PUT', '/api/account/password', body)).statusCode).toBe(204);
    await expectInvalid(token);
  });

  it('keeps the link when the new password is refused', async () => {
    const token = await createLink();
    expect((await reset(token, 'short')).statusCode).toBe(400);
    expect((await reset(token)).statusCode).toBe(200);
  });

  it.each(['', 'unknown'])('refuses the token "%s"', (token) => expectInvalid(token));
});
