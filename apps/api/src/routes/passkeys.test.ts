import { schema } from '@smi/db';
import { managedAccountsSchema } from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
  browser = await server.addMember(member);
});
afterEach(async () => {
  vi.useRealTimers();
  await server.close();
});

const isSignedIn = (from: TestBrowser) => from.isSignedIn();

const confirm = (from = browser, password = member.password) =>
  from.auth('/confirm-password', { password });

const askCreation = (from = browser) => from.auth('/passkey/generate-register-options');

async function startCreation(from = browser, password = member.password): Promise<string> {
  await confirm(from, password);
  const response = await askCreation(from);
  expect(response.statusCode).toBe(200);
  return response.json<{ challenge: string }>().challenge;
}

const finishCreation = (credential: object, from = browser) =>
  from.auth('/passkey/verify-registration', { response: credential, name: 'Phone' });

async function add(from = browser, password = member.password): Promise<TestPasskey> {
  const passkey = new TestPasskey(passkeys);
  const challenge = await startCreation(from, password);
  expect((await finishCreation(passkey.create(challenge), from)).statusCode).toBe(200);
  return passkey;
}

const askSignIn = (from: TestBrowser) => from.auth('/passkey/generate-authenticate-options');

const startSignIn = async (from: TestBrowser) =>
  (await askSignIn(from)).json<{ challenge: string }>().challenge;

const finishSignIn = (from: TestBrowser, credential: object) =>
  from.auth('/passkey/verify-authentication', { response: credential });

const list = async (from = browser) =>
  (await from.auth('/passkey/list-user-passkeys')).json<{ id: string; name: string }[]>();

describe('sign-in', () => {
  it('needs neither the address nor the password', async () => {
    const passkey = await add();
    const phone = server.browser();
    await finishSignIn(phone, passkey.signIn(await startSignIn(phone)));
    expect(await phone.state()).toMatchObject({
      status: 'signed-in',
      account: { email: member.email },
    });
  });

  it('does not accept the same answer twice', async () => {
    const passkey = await add();
    const phone = server.browser();
    const answer = passkey.signIn(await startSignIn(phone));
    expect((await finishSignIn(phone, answer)).statusCode).toBe(200);
    expect((await finishSignIn(server.browser(), answer)).statusCode).toBe(400);
    const other = server.browser();
    await startSignIn(other);
    expect((await finishSignIn(other, answer)).statusCode).toBe(400);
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
    expect(await isSignedIn(phone)).toBe(false);
  });

  it('is refused with an unknown passkey', async () => {
    const phone = server.browser();
    const answer = new TestPasskey(passkeys).signIn(await startSignIn(phone));
    const response = await finishSignIn(phone, answer);
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ code: 'PASSKEY_NOT_FOUND' });
  });

  it('is refused to a disabled account', async () => {
    const passkey = await add();
    const accounts = await administrator.send('GET', '/api/admin/accounts');
    const id = managedAccountsSchema.parse(accounts.json())[1]?.id ?? '';
    await administrator.auth('/admin/ban-user', { userId: id });
    const phone = server.browser();
    const response = await finishSignIn(phone, passkey.signIn(await startSignIn(phone)));
    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ code: 'BANNED_USER' });
    expect(await isSignedIn(phone)).toBe(false);
  });

  it('is limited per network', async () => {
    const phone = server.browser();
    for (let index = 0; index < 30; index += 1) await startSignIn(phone);
    expect((await askSignIn(phone)).statusCode).toBe(429);
  });
});

describe('creation', () => {
  it('requires the password, with a limited number of attempts', async () => {
    expect((await askCreation()).statusCode).toBe(403);
    for (let index = 0; index < 5; index += 1) {
      expect((await confirm(browser, 'wrong')).statusCode).toBe(400);
    }
    expect((await confirm()).statusCode).toBe(429);
    expect((await askCreation()).statusCode).toBe(403);
  });

  it('requires the password again for each passkey, and after 5 minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    await startCreation();
    expect((await askCreation()).statusCode).toBe(403);
    await confirm();
    vi.setSystemTime(Date.now() + 5 * 60 * 1000);
    expect((await askCreation()).statusCode).toBe(403);
  });

  it('does not ask for a password to an account that has none', async () => {
    server.database.db.update(schema.account).set({ providerId: 'oidc', password: null }).run();
    expect((await askCreation()).statusCode).toBe(200);
  });

  it.each([{ origin: 'https://example.com' }, { verified: false }])(
    'refuses a passkey created with %o',
    async (ceremony) => {
      const challenge = await startCreation();
      const response = await finishCreation(new TestPasskey(passkeys).create(challenge, ceremony));
      expect(response.statusCode).toBe(400);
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

    const remove = (from: TestBrowser) => from.auth('/passkey/delete-passkey', { id: mine?.id });
    expect((await remove(administrator)).statusCode).not.toBe(200);
    expect(await list()).toHaveLength(1);
    expect((await remove(browser)).statusCode).toBe(200);
    expect(await list()).toEqual([]);
    expect(await list(administrator)).toHaveLength(1);
    const phone = server.browser();
    const response = await finishSignIn(phone, passkey.signIn(await startSignIn(phone)));
    expect(response.json()).toMatchObject({ code: 'PASSKEY_NOT_FOUND' });
  });

  it('requires a session', async () => {
    const stranger = server.browser();
    for (const response of [
      await stranger.auth('/passkey/list-user-passkeys'),
      await confirm(stranger),
      await askCreation(stranger),
      await finishCreation({}, stranger),
      await stranger.auth('/passkey/delete-passkey', { id: '1' }),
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
  const response = await askSignIn(other.browser());
  expect(response.statusCode).toBe(404);
  await other.close();
});
