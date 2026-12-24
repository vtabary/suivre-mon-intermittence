import { schema } from '@smi/db';
import {
  backupCodesSchema,
  createdPasswordResetSchema,
  managedAccountsSchema,
  signInMethodsSchema,
  twoFactorSetupSchema,
  type TwoFactorSetup,
} from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashPassword } from '../auth/password.ts';
import { UserRepository } from '../repositories/users.ts';
import { decodeKey, readCode } from '../test-authenticators.ts';
import { admin, createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const member = { email: 'member@example.org', password: 'another password' };
const { password } = member;
let server: TestServer;
let administrator: TestBrowser;
let browser: TestBrowser;

const minutes = (count: number) => count * 60 * 1000;
const wait = (duration: number) => vi.setSystemTime(Date.now() + duration);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  server = createTestServer();
  administrator = await server.setup();
  const users = new UserRepository(server.database.db);
  users.createMember(member.email, await hashPassword(password));
  browser = await signIn();
});
afterEach(async () => {
  vi.useRealTimers();
  await server.close();
});

async function signIn(account = member): Promise<TestBrowser> {
  const created = server.browser();
  await created.send('POST', '/api/session', account);
  return created;
}

const isSignedIn = async (from: TestBrowser) =>
  (await from.send('GET', '/api/account/sessions')).statusCode === 200;

const statusOf = async (from: TestBrowser) =>
  (await from.send('GET', '/api/session')).json<{ status: string }>().status;

const enter = (from: TestBrowser, code: string, kind = 'app') =>
  from.send('POST', '/api/session/two-factor', { kind, code });

async function prepare(from = browser): Promise<TwoFactorSetup> {
  const response = await from.send('POST', '/api/account/two-factor', { password });
  expect(response.statusCode).toBe(201);
  return twoFactorSetupSchema.parse(response.json());
}

/** Protects the account, then waits until the application displays another code. */
async function protect(): Promise<TwoFactorSetup> {
  const setup = await prepare();
  const code = readCode(setup.key);
  expect((await browser.send('PUT', '/api/account/two-factor', { code })).statusCode).toBe(204);
  wait(minutes(3));
  return setup;
}

const readState = async (from = browser) =>
  signInMethodsSchema.parse((await from.send('GET', '/api/account/sign-in-methods')).json())
    .twoFactor;

describe('activation', () => {
  it('requires nothing until a first code is right', async () => {
    const { key, uri } = await prepare();
    expect(uri).toContain('member%40example.org');
    const refused = await browser.send('PUT', '/api/account/two-factor', { code: '000000' });
    expect(refused.statusCode).toBe(401);
    expect(refused.json()).toMatchObject({ code: 'invalid_code' });
    expect(await readState()).toBeNull();
    expect(await isSignedIn(await signIn())).toBe(true);

    const code = readCode(key).replace(/^.../, '$& ');
    expect((await browser.send('PUT', '/api/account/two-factor', { code })).statusCode).toBe(204);
    expect(await isSignedIn(browser)).toBe(true);
    expect(await readState()).toEqual({ backupCodesLeft: 10 });
  });

  it('requires the password, with a limited number of attempts', async () => {
    const codes = [];
    for (let index = 0; index < 6; index += 1) {
      const body = { password: 'wrong' };
      codes.push((await browser.send('POST', '/api/account/two-factor', body)).statusCode);
    }
    expect(codes).toEqual([403, 403, 403, 403, 403, 429]);
  });

  it('is refused when an application already protects the account', async () => {
    const { key } = await protect();
    for (const response of [
      await browser.send('POST', '/api/account/two-factor', { password }),
      await browser.send('PUT', '/api/account/two-factor', { code: readCode(key) }),
    ]) {
      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ code: 'two_factor_already_enabled' });
    }
  });

  it('does not store the secrets in clear', async () => {
    const { key, backupCodes } = await protect();
    const [stored] = server.database.db.select().from(schema.twoFactor).all();
    expect(stored?.verified).toBe(true);
    expect(stored?.backupCodes).not.toContain(backupCodes[0]);
    expect(stored?.secret).not.toContain(key);
    expect(stored?.secret).not.toContain(decodeKey(key).toString());
  });
});

describe('sign-in', () => {
  it('opens no session before the code', async () => {
    const { key } = await protect();
    const phone = server.browser();
    const first = await phone.send('POST', '/api/session', member);
    expect(first.json()).toEqual({ status: 'two-factor-required' });
    expect(phone.cookie).toBeUndefined();
    const sessions = server.database.db.select().from(schema.session).all();
    expect(sessions).toHaveLength(2);
    // Not even with a cookie that the browser would have kept.
    for (const { value } of first.cookies.filter(({ name }) => name === 'smi.session_token')) {
      const forged = server.browser();
      forged.cookie = value;
      expect(await isSignedIn(forged)).toBe(false);
    }
    expect(await isSignedIn(phone)).toBe(false);
    expect(await statusOf(phone)).toBe('two-factor-required');

    const response = await enter(phone, readCode(key));
    expect(response.json()).toMatchObject({
      status: 'signed-in',
      account: { email: member.email, role: 'member' },
    });
    expect(await isSignedIn(phone)).toBe(true);
    expect(await statusOf(phone)).toBe('signed-in');
  });

  it('refuses a code that is wrong, too old or already used', async () => {
    const { key } = await protect();
    const code = readCode(key);
    expect((await enter(await signIn(), code)).statusCode).toBe(200);

    const phone = await signIn();
    for (const refused of [code, readCode(key, Date.now() - minutes(2)), 'abcdef', '']) {
      const response = await enter(phone, refused);
      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ code: 'invalid_code' });
    }
    wait(30_000);
    expect((await enter(phone, readCode(key))).statusCode).toBe(200);
  });

  it('lets only one of two simultaneous requests use a code', async () => {
    const { key } = await protect();
    const phones = [await signIn(), await signIn()];
    const code = readCode(key);
    const responses = await Promise.all(phones.map((phone) => enter(phone, code)));
    expect(responses.map(({ statusCode }) => statusCode).sort()).toEqual([200, 401]);
  });

  it('refuses the code of activation', async () => {
    const { key } = await prepare();
    const code = readCode(key);
    await browser.send('PUT', '/api/account/two-factor', { code });
    expect((await enter(await signIn(), code)).statusCode).toBe(401);
  });

  it('accepts a backup code only once', async () => {
    const { backupCodes } = await protect();
    const [code = ''] = backupCodes;
    const phone = await signIn();
    expect((await enter(phone, code, 'backup')).statusCode).toBe(200);
    expect(await readState(phone)).toEqual({ backupCodesLeft: 9 });
    expect((await enter(await signIn(), code, 'backup')).statusCode).toBe(401);
  });

  it('asks for the password again after 5 wrong codes, or 10 minutes', async () => {
    const { key } = await protect();
    const phone = await signIn();
    for (let index = 0; index < 5; index += 1) await enter(phone, '000000');
    const slow = await signIn();
    for (const from of [phone, server.browser()]) {
      const response = await enter(from, readCode(key));
      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ code: 'two_factor_expired' });
    }
    expect(await statusOf(phone)).toBe('signed-out');

    wait(minutes(11));
    expect((await enter(slow, readCode(key))).json()).toMatchObject({ code: 'two_factor_expired' });
    expect(await statusOf(slow)).toBe('signed-out');
  });

  it('blocks the account for 15 minutes after 10 wrong codes', async () => {
    const { key } = await protect();
    for (let index = 0; index < 10; index += 1) await enter(await signIn(), '000000');
    const blocked = await enter(await signIn(), readCode(key));
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json()).toMatchObject({ code: 'too_many_attempts' });
    wait(minutes(16));
    expect((await enter(await signIn(), readCode(key))).statusCode).toBe(200);
  });

  it('can be given up', async () => {
    const { key } = await protect();
    const phone = await signIn();
    expect((await phone.send('DELETE', '/api/session')).statusCode).toBe(204);
    expect(await statusOf(phone)).toBe('signed-out');
    expect((await enter(phone, readCode(key))).statusCode).toBe(401);
  });

  it('is refused if the account is disabled in the meantime', async () => {
    const { key } = await protect();
    const phone = await signIn();
    await administrator.send('PUT', `/api/admin/accounts/${await memberId()}`, { disabled: true });
    expect((await enter(phone, readCode(key))).statusCode).toBe(401);
    expect(await isSignedIn(phone)).toBe(false);
  });

  it('is still required after a password reset', async () => {
    const { key } = await protect();
    const url = `/api/admin/accounts/${await memberId()}/password-reset`;
    const link = await administrator.send('POST', url);
    const { token } = createdPasswordResetSchema.parse(link.json());
    const phone = server.browser();
    const body = { token, password: 'a brand new password' };
    const response = await phone.send('POST', '/api/password-resets', body);
    expect(response.json()).toEqual({ status: 'two-factor-required' });
    expect(await isSignedIn(phone)).toBe(false);
    expect((await enter(phone, readCode(key))).statusCode).toBe(200);
  });
});

describe('management', () => {
  it('replaces the backup codes', async () => {
    const { backupCodes } = await protect();
    const url = '/api/account/two-factor/backup-codes';
    expect((await browser.send('POST', url, { password: 'wrong' })).statusCode).toBe(403);
    const response = await browser.send('POST', url, { password });
    const renewed = backupCodesSchema.parse(response.json()).backupCodes;
    expect(renewed).toHaveLength(10);
    const phone = await signIn();
    expect((await enter(phone, backupCodes[0] ?? '', 'backup')).statusCode).toBe(401);
    expect((await enter(phone, renewed[0] ?? '', 'backup')).statusCode).toBe(200);
  });

  it('is turned off with the password', async () => {
    await protect();
    const url = '/api/account/two-factor/disable';
    expect((await browser.send('POST', url, { password: 'wrong' })).statusCode).toBe(403);
    expect((await browser.send('POST', url, { password })).statusCode).toBe(204);
    expect(await isSignedIn(browser)).toBe(true);
    expect(await readState()).toBeNull();
    expect(await isSignedIn(await signIn())).toBe(true);
    expect((await browser.send('POST', url, { password })).statusCode).toBe(409);
  });

  it('requires a session', async () => {
    const stranger = server.browser();
    for (const response of [
      await stranger.send('POST', '/api/account/two-factor', { password }),
      await stranger.send('PUT', '/api/account/two-factor', { code: '000000' }),
      await stranger.send('POST', '/api/account/two-factor/disable', { password }),
      await stranger.send('POST', '/api/account/two-factor/backup-codes', { password }),
    ]) {
      expect(response.statusCode).toBe(401);
    }
  });

  it('only concerns the account that asks for it', async () => {
    await protect();
    expect(await readState(administrator)).toBeNull();
    expect(await isSignedIn(await signIn(admin))).toBe(true);
  });
});

const listAccounts = async () =>
  managedAccountsSchema.parse((await administrator.send('GET', '/api/admin/accounts')).json());

const memberId = async () =>
  (await listAccounts()).find(({ email }) => email === member.email)?.id ?? '';

describe('reset by the administrator', () => {
  it('lets someone who lost their device sign in with the password', async () => {
    await protect();
    expect((await listAccounts()).map(({ hasSecondFactor }) => hasSecondFactor)).toEqual([
      false,
      true,
    ]);
    const url = `/api/admin/accounts/${await memberId()}/second-factors`;
    expect((await browser.send('DELETE', url)).statusCode).toBe(403);
    expect((await administrator.send('DELETE', url)).statusCode).toBe(204);
    // The lost device can be the one that is signed in.
    expect(await isSignedIn(browser)).toBe(false);
    expect(await isSignedIn(await signIn())).toBe(true);
    expect((await listAccounts()).some(({ hasSecondFactor }) => hasSecondFactor)).toBe(false);
  });

  it('is impossible on the administrator', async () => {
    const id = (await listAccounts()).find(({ role }) => role === 'admin')?.id ?? '';
    const response = await administrator.send('DELETE', `/api/admin/accounts/${id}/second-factors`);
    expect(response.statusCode).toBe(409);
    expect(await isSignedIn(administrator)).toBe(true);
  });
});
