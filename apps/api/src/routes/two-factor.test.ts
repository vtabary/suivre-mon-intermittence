import { schema } from '@smi/db';
import {
  createdPasswordResetSchema,
  managedAccountsSchema,
  signInMethodsSchema,
} from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
  browser = await server.addMember(member);
});
afterEach(async () => {
  vi.useRealTimers();
  await server.close();
});

async function signIn(account = member): Promise<TestBrowser> {
  const created = server.browser();
  await created.auth('/sign-in/email', account);
  return created;
}

const isSignedIn = (from: TestBrowser) => from.isSignedIn();

const statusOf = async (from: TestBrowser) => (await from.state()).status;

const enter = (from: TestBrowser, code: string, kind = 'totp') =>
  from.auth(`/two-factor/verify-${kind}`, { code });

/** Starts the activation, and returns the key given to the application. */
async function prepare(): Promise<{ key: string; uri: string; backupCodes: string[] }> {
  const response = await browser.auth('/two-factor/enable', { password });
  expect(response.statusCode).toBe(200);
  const setup = response.json<{ totpURI: string; backupCodes: string[] }>();
  const key = new URL(setup.totpURI).searchParams.get('secret') ?? '';
  return { key, uri: setup.totpURI, backupCodes: setup.backupCodes };
}

/** A code that was already refused is not even checked. */
const wrongCode = (index: number) => String(index).padStart(6, '0');

/** Protects the account, then waits until the application displays another code. */
async function protect(): ReturnType<typeof prepare> {
  const setup = await prepare();
  expect((await enter(browser, readCode(setup.key))).statusCode).toBe(200);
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
    const refused = await enter(browser, '000000');
    expect(refused.statusCode).toBe(401);
    expect(refused.json()).toMatchObject({ code: 'INVALID_CODE' });
    expect(await readState()).toBeNull();
    expect(await isSignedIn(await signIn())).toBe(true);

    expect((await enter(browser, readCode(key))).statusCode).toBe(200);
    expect(await isSignedIn(browser)).toBe(true);
    expect(await readState()).toEqual({ backupCodesLeft: 10 });
  });

  it('requires the password, with a limited number of attempts', async () => {
    const codes = [];
    for (let index = 0; index < 6; index += 1) {
      const body = { password: 'wrong' };
      codes.push((await browser.auth('/two-factor/enable', body)).statusCode);
    }
    expect(codes).toEqual([400, 400, 400, 400, 400, 429]);
  });

  it('is refused when an application already protects the account', async () => {
    const { key } = await protect();
    const response = await browser.auth('/two-factor/enable', { password });
    expect(response.json()).toMatchObject({ code: 'TOTP_ALREADY_ENABLED' });
    expect((await enter(await signIn(), readCode(key))).statusCode).toBe(200);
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
    const first = await phone.auth('/sign-in/email', member);
    expect(first.json()).toMatchObject({ twoFactorRedirect: true });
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

    await enter(phone, readCode(key));
    expect(await phone.state()).toMatchObject({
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
      expect(response.json()).toMatchObject({ code: 'INVALID_CODE' });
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
    await enter(browser, code);
    expect((await enter(await signIn(), code)).statusCode).toBe(401);
  });

  it('never trusts a device', async () => {
    const { key } = await protect();
    const phone = await signIn();
    const body = { code: readCode(key), trustDevice: true };
    const response = await phone.auth('/two-factor/verify-totp', body);
    expect(response.statusCode).toBe(200);
    expect(response.cookies.some(({ name }) => name.includes('trust'))).toBe(false);
  });

  it('accepts a backup code only once', async () => {
    const { backupCodes } = await protect();
    const [code = ''] = backupCodes;
    const phone = await signIn();
    expect((await enter(phone, code, 'backup-code')).statusCode).toBe(200);
    expect(await readState(phone)).toEqual({ backupCodesLeft: 9 });
    expect((await enter(await signIn(), code, 'backup-code')).statusCode).toBe(401);
  });

  it('asks for the password again after 5 wrong codes, or 10 minutes', async () => {
    const { key } = await protect();
    const phone = await signIn();
    for (let index = 0; index < 5; index += 1) await enter(phone, wrongCode(index));
    const slow = await signIn();
    expect((await enter(phone, readCode(key))).json()).toMatchObject({
      code: 'TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE',
    });
    expect((await enter(server.browser(), readCode(key))).json()).toMatchObject({
      code: 'INVALID_TWO_FACTOR_COOKIE',
    });
    expect(await statusOf(phone)).toBe('signed-out');

    wait(minutes(11));
    expect((await enter(slow, readCode(key))).json()).toMatchObject({
      code: 'INVALID_TWO_FACTOR_COOKIE',
    });
    expect(await statusOf(slow)).toBe('signed-out');
  });

  it('blocks the account for 15 minutes after 10 wrong codes', async () => {
    const { key } = await protect();
    for (let index = 0; index < 10; index += 1) {
      await enter(await signIn(), wrongCode(index));
    }
    const blocked = await enter(await signIn(), readCode(key));
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json()).toMatchObject({ code: 'ACCOUNT_TEMPORARILY_LOCKED' });
    wait(minutes(16));
    expect((await enter(await signIn(), readCode(key))).statusCode).toBe(200);
  });

  it('can be given up', async () => {
    const { key } = await protect();
    const phone = await signIn();
    expect((await phone.auth('/sign-out', {})).statusCode).toBe(200);
    expect(await statusOf(phone)).toBe('signed-out');
    expect((await enter(phone, readCode(key))).statusCode).toBe(401);
  });

  it('is refused if the account is disabled in the meantime', async () => {
    const { key } = await protect();
    const phone = await signIn();
    await administrator.auth('/admin/ban-user', { userId: await memberId() });
    expect((await enter(phone, readCode(key))).statusCode).toBe(401);
    expect(await isSignedIn(phone)).toBe(false);
  });

  it('is still required after a password reset', async () => {
    const { key } = await protect();
    const url = `/api/admin/accounts/${await memberId()}/password-reset`;
    const link = await administrator.send('POST', url);
    const { token } = createdPasswordResetSchema.parse(link.json());
    const newPassword = 'a brand new password';
    await server.browser().auth('/reset-password', { token, newPassword });
    const phone = await signIn({ ...member, password: newPassword });
    expect(await statusOf(phone)).toBe('two-factor-required');
    expect((await enter(phone, readCode(key))).statusCode).toBe(200);
  });
});

describe('management', () => {
  it('replaces the backup codes', async () => {
    const { backupCodes } = await protect();
    const url = '/two-factor/generate-backup-codes';
    expect((await browser.auth(url, { password: 'wrong' })).statusCode).toBe(400);
    const response = await browser.auth(url, { password });
    const renewed = response.json<{ backupCodes: string[] }>().backupCodes;
    expect(renewed).toHaveLength(10);
    const phone = await signIn();
    expect((await enter(phone, backupCodes[0] ?? '', 'backup-code')).statusCode).toBe(401);
    expect((await enter(phone, renewed[0] ?? '', 'backup-code')).statusCode).toBe(200);
  });

  it('is turned off with the password', async () => {
    await protect();
    const url = '/two-factor/disable';
    expect((await browser.auth(url, { password: 'wrong' })).statusCode).toBe(400);
    expect((await browser.auth(url, { password })).statusCode).toBe(200);
    expect(await isSignedIn(browser)).toBe(true);
    expect(await readState()).toBeNull();
    expect(await isSignedIn(await signIn())).toBe(true);
  });

  it('requires a session', async () => {
    const stranger = server.browser();
    for (const response of [
      await stranger.auth('/two-factor/enable', { password }),
      await enter(stranger, '000000'),
      await stranger.auth('/two-factor/disable', { password }),
      await stranger.auth('/two-factor/generate-backup-codes', { password }),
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
