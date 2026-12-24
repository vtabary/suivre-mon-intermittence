import { schema } from '@smi/db';
import { managedAccountsSchema, passkeyOptionsSchema, passkeysSchema } from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashPassword } from '../auth/password.ts';
import { UserRepository } from '../repositories/users.ts';
import { TestPasskey } from '../test-authenticators.ts';
import { admin, createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const passkeys = { domain: 'smi.example.org', origin: 'https://smi.example.org' };
const member = { email: 'member@example.org', password: 'another password' };
let server: TestServer;
let administrator: TestBrowser;
let browser: TestBrowser;

beforeEach(async () => {
  server = createTestServer({ passkeys });
  administrator = await server.setup();
  const users = new UserRepository(server.database.db);
  users.createMember(member.email, await hashPassword(member.password));
  browser = server.browser();
  await browser.send('POST', '/api/session', member);
});
afterEach(async () => {
  vi.useRealTimers();
  await server.close();
});

const isSignedIn = async (from: TestBrowser) =>
  (await from.send('GET', '/api/account/sessions')).statusCode === 200;

const askCreation = (from = browser, password = member.password) =>
  from.send('POST', '/api/account/passkeys/options', { password });

async function startCreation(from = browser, password = member.password): Promise<string> {
  const response = await askCreation(from, password);
  expect(response.statusCode).toBe(200);
  return passkeyOptionsSchema.parse(response.json()).challenge;
}

const finishCreation = (credential: object, from = browser) =>
  from.send('POST', '/api/account/passkeys', { credential, name: 'Phone' });

async function add(from = browser, password = member.password): Promise<TestPasskey> {
  const passkey = new TestPasskey(passkeys);
  const challenge = await startCreation(from, password);
  expect((await finishCreation(passkey.create(challenge), from)).statusCode).toBe(204);
  return passkey;
}

async function startSignIn(from: TestBrowser): Promise<string> {
  const response = await from.send('POST', '/api/passkeys/sign-in/options');
  return passkeyOptionsSchema.parse(response.json()).challenge;
}

const finishSignIn = (from: TestBrowser, credential: object) =>
  from.send('POST', '/api/passkeys/sign-in', { credential });

const list = async (from = browser) =>
  passkeysSchema.parse((await from.send('GET', '/api/account/passkeys')).json());

describe('sign-in', () => {
  it('needs neither the address nor the password', async () => {
    const passkey = await add();
    const phone = server.browser();
    const response = await finishSignIn(phone, passkey.signIn(await startSignIn(phone)));
    expect(response.json()).toMatchObject({
      status: 'signed-in',
      account: { email: member.email },
    });
    expect(await isSignedIn(phone)).toBe(true);
  });

  it('does not accept the same answer twice', async () => {
    const passkey = await add();
    const phone = server.browser();
    const answer = passkey.signIn(await startSignIn(phone));
    expect((await finishSignIn(phone, answer)).statusCode).toBe(200);
    expect((await finishSignIn(server.browser(), answer)).statusCode).toBe(400);
    const other = server.browser();
    await startSignIn(other);
    expect((await finishSignIn(other, answer)).json()).toMatchObject({ code: 'passkey_failed' });
    expect(await isSignedIn(other)).toBe(false);
  });

  it.each([
    ['from another website', { origin: 'https://example.com' }],
    ['if the device did not check who uses it', { verified: false }],
  ])('is refused %s', async (_, ceremony) => {
    const passkey = await add();
    const phone = server.browser();
    const answer = passkey.signIn(await startSignIn(phone), ceremony);
    const response = await finishSignIn(phone, answer);
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: 'passkey_failed' });
    expect(await isSignedIn(phone)).toBe(false);
  });

  it('is refused with an unknown passkey', async () => {
    const phone = server.browser();
    const answer = new TestPasskey(passkeys).signIn(await startSignIn(phone));
    const response = await finishSignIn(phone, answer);
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ code: 'passkey_unknown' });
  });

  it('is refused to a disabled account', async () => {
    const passkey = await add();
    const accounts = await administrator.send('GET', '/api/admin/accounts');
    const id = managedAccountsSchema.parse(accounts.json())[1]?.id ?? '';
    await administrator.send('PUT', `/api/admin/accounts/${id}`, { disabled: true });
    const phone = server.browser();
    const response = await finishSignIn(phone, passkey.signIn(await startSignIn(phone)));
    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ code: 'account_disabled' });
    expect(await isSignedIn(phone)).toBe(false);
  });

  it('is limited per network', async () => {
    const phone = server.browser();
    for (let index = 0; index < 30; index += 1) await startSignIn(phone);
    expect((await phone.send('POST', '/api/passkeys/sign-in/options')).statusCode).toBe(429);
  });
});

describe('creation', () => {
  it('requires the password, with a limited number of attempts', async () => {
    const missing = await browser.send('POST', '/api/account/passkeys/options', {});
    expect(missing.statusCode).toBe(403);
    for (let index = 0; index < 4; index += 1) {
      expect((await askCreation(browser, 'wrong')).statusCode).toBe(403);
    }
    expect((await askCreation()).statusCode).toBe(429);
  });

  it('does not ask for a password to an account that has none', async () => {
    server.database.db.update(schema.account).set({ providerId: 'oidc', password: null }).run();
    expect((await browser.send('POST', '/api/account/passkeys/options', {})).statusCode).toBe(200);
  });

  it.each([{ origin: 'https://example.com' }, { verified: false }])(
    'refuses a passkey created with %o',
    async (ceremony) => {
      const challenge = await startCreation();
      const response = await finishCreation(new TestPasskey(passkeys).create(challenge, ceremony));
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ code: 'passkey_failed' });
      expect(await list()).toEqual([]);
    },
  );

  it('cannot start with the challenge of a sign-in', async () => {
    const answer = new TestPasskey(passkeys).create(await startSignIn(browser));
    expect((await finishCreation(answer)).statusCode).toBe(400);
    expect(await list()).toEqual([]);
  });
});

describe('management', () => {
  it('lists and removes the passkeys of the account only', async () => {
    const passkey = await add();
    await add(administrator, admin.password);
    const [mine, ...others] = await list();
    expect(mine?.name).toBe('Phone');
    expect(others).toEqual([]);

    const url = `/api/account/passkeys/${mine?.id ?? ''}`;
    expect((await administrator.send('DELETE', url)).statusCode).toBe(404);
    expect((await browser.send('DELETE', url)).statusCode).toBe(204);
    expect(await list()).toEqual([]);
    expect(await list(administrator)).toHaveLength(1);
    const phone = server.browser();
    const response = await finishSignIn(phone, passkey.signIn(await startSignIn(phone)));
    expect(response.json()).toMatchObject({ code: 'passkey_unknown' });
  });

  it('requires a session', async () => {
    const stranger = server.browser();
    for (const response of [
      await stranger.send('GET', '/api/account/passkeys'),
      await askCreation(stranger),
      await finishCreation({}, stranger),
      await stranger.send('DELETE', '/api/account/passkeys/1'),
    ]) {
      expect(response.statusCode).toBe(401);
    }
  });

  it('lets the administrator remove those of a lost device', async () => {
    const passkey = await add();
    const accounts = managedAccountsSchema.parse(
      (await administrator.send('GET', '/api/admin/accounts')).json(),
    );
    expect(accounts[1]?.hasSecondFactor).toBe(true);
    const url = `/api/admin/accounts/${accounts[1]?.id ?? ''}/second-factors`;
    expect((await administrator.send('DELETE', url)).statusCode).toBe(204);
    const phone = server.browser();
    expect((await finishSignIn(phone, passkey.signIn(await startSignIn(phone)))).statusCode).toBe(
      401,
    );
  });
});

it('tells visitors where passkeys work, and offers nothing elsewhere', async () => {
  const read = async (from: TestServer) =>
    (await from.browser().send('GET', '/api/sign-in-options')).json<{ passkeyOrigin: unknown }>();
  expect((await read(server)).passkeyOrigin).toBe(passkeys.origin);
  const other = createTestServer();
  expect((await read(other)).passkeyOrigin).toBeNull();
  const response = await other.browser().send('POST', '/api/passkeys/sign-in/options');
  expect(response.statusCode).toBe(404);
  await other.close();
});
