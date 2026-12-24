import { schema } from '@smi/db';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { admin, createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const guest = { email: 'guest@example.org', password: 'another password' };
let server: TestServer;
let browser: TestBrowser;

beforeEach(async () => {
  server = createTestServer();
  browser = await server.setup();
});
afterEach(() => server.close());

const closed = { openRegistration: false, openOidcRegistration: false };

const setOpen = (openRegistration: boolean) =>
  browser.send('PUT', '/api/admin/settings', { ...closed, openRegistration });

const signUp = (account = guest, from = server.browser(), token?: string) =>
  from.signUp(account, token);

const options = async (): Promise<unknown> =>
  (await server.browser().send('GET', '/api/sign-in-options')).json();

const countUsers = () => server.database.db.select().from(schema.user).all().length;

async function expectClosed() {
  const response = await signUp();
  expect(response.statusCode).toBe(403);
  expect(response.json()).toMatchObject({ code: 'REGISTRATION_CLOSED' });
  expect(countUsers()).toBe(1);
}

describe('open registration', () => {
  it('is closed by default, and follows the choice of the administrator', async () => {
    expect((await browser.send('GET', '/api/admin/settings')).json()).toEqual(closed);
    expect(await options()).toMatchObject({ openRegistration: false });
    await expectClosed();

    expect((await setOpen(true)).json()).toEqual({ ...closed, openRegistration: true });
    expect(await options()).toMatchObject({ openRegistration: true });
    await setOpen(false);
    expect(await options()).toMatchObject({ openRegistration: false });
    await expectClosed();
  });

  it('creates an ordinary account and signs it in', async () => {
    await setOpen(true);
    const phone = server.browser();
    const forged = { ...guest, name: 'Camille', role: 'admin' };
    expect((await phone.auth('/sign-up/email', forged)).statusCode).toBe(400);
    await signUp({ ...guest, emailVerified: true } as typeof guest, phone);
    expect(await phone.state()).toMatchObject({
      account: { email: guest.email, role: 'member', emailConfirmed: false },
    });
  });

  it('refuses the sign-up when registration closes in the meantime', async () => {
    await setOpen(true);
    const pending = signUp();
    await setOpen(false);
    expect((await pending).statusCode).toBe(403);
    expect(countUsers()).toBe(1);
  });

  it('does not make an invalid invitation acceptable', async () => {
    await setOpen(true);
    expect((await signUp(guest, server.browser(), 'unknown')).statusCode).toBe(404);
  });

  it('limits the number of addresses tried from a network', async () => {
    await setOpen(true);
    const codes = [];
    // The administrator already signed up from the same network.
    for (let index = 0; index < 10; index += 1) codes.push((await signUp(admin)).statusCode);
    expect(codes).toEqual([...Array<number>(9).fill(422), 429]);
  });

  it('refuses a malformed setting', async () => {
    const response = await browser.send('PUT', '/api/admin/settings', {
      ...closed,
      openRegistration: 'no',
    });
    expect(response.statusCode).toBe(400);
  });
});
