import { schema } from '@smi/db';
import { createdInvitationSchema, invitationsSchema } from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { invitationLifetime } from '../repositories/invitations.ts';
import { admin, createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const guest = { email: 'guest@example.org', password: 'another password' };
let server: TestServer;
let browser: TestBrowser;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  server = createTestServer();
  browser = await server.setup();
});
afterEach(async () => {
  vi.useRealTimers();
  await server.close();
});

async function invite(label = '') {
  const response = await browser.send('POST', '/api/admin/invitations', { label });
  expect(response.statusCode).toBe(201);
  return createdInvitationSchema.parse(response.json());
}

const list = async () =>
  invitationsSchema.parse((await browser.send('GET', '/api/admin/invitations')).json());

const check = (token: string) => server.browser().send('POST', '/api/invitations/check', { token });

const signUp = (token: string, account = guest, from = server.browser()) =>
  from.send('POST', '/api/accounts', { token, ...account });

const countUsers = () => server.database.db.select().from(schema.user).all().length;

async function expectInvalid(token: string) {
  for (const response of [await check(token), await signUp(token)]) {
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ code: 'invalid_invitation' });
  }
  expect(countUsers()).toBe(1);
}

describe('management of invitations', () => {
  it('lists the pending ones without their token, which is not stored either', async () => {
    const { invitation, token } = await invite('  Camille ');
    expect(invitation.label).toBe('Camille');
    expect(Date.parse(invitation.expiresAt) - Date.now()).toBe(invitationLifetime);

    const response = await browser.send('GET', '/api/admin/invitations');
    expect(response.json()).toEqual([invitation]);
    const stored = server.database.db.select().from(schema.invitation).all();
    expect(JSON.stringify(stored)).not.toContain(token);
  });

  it('is closed to visitors and to other accounts', async () => {
    const { invitation, token } = await invite();
    const member = server.browser();
    await signUp((await invite()).token, guest, member);
    for (const [from, status, code] of [
      [server.browser(), 401, 'unauthenticated'],
      [member, 403, 'forbidden'],
    ] as const) {
      for (const response of [
        await from.send('GET', '/api/admin/invitations'),
        await from.send('POST', '/api/admin/invitations', { label: '' }),
        await from.send('DELETE', `/api/admin/invitations/${invitation.id}`),
      ]) {
        expect(response.statusCode).toBe(status);
        expect(response.json()).toMatchObject({ code });
      }
    }
    expect(await list()).toHaveLength(1);
    expect((await check(token)).statusCode).toBe(200);
  });
});

describe('sign-up with an invitation', () => {
  it('creates an ordinary account and signs it in', async () => {
    const { invitation, token } = await invite();
    expect((await check(token)).json()).toEqual({
      email: null,
      expiresAt: invitation.expiresAt,
    });

    const phone = server.browser();
    const response = await signUp(token, { ...guest, email: 'Guest@Example.org' }, phone);
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      status: 'signed-in',
      account: { email: guest.email, role: 'member' },
    });
    expect((await phone.send('GET', '/api/account/sessions')).statusCode).toBe(200);
    expect((await server.browser().send('POST', '/api/session', guest)).statusCode).toBe(200);
  });

  it('works only once, even with simultaneous requests', async () => {
    const { token } = await invite();
    const responses = await Promise.all(
      ['a', 'b', 'c'].map((name) => signUp(token, { ...guest, email: `${name}@example.org` })),
    );
    expect(responses.map(({ statusCode }) => statusCode).sort()).toEqual([201, 404, 404]);
    expect((await check(token)).statusCode).toBe(404);
    expect(countUsers()).toBe(2);
    expect(await list()).toEqual([]);
  });

  it('refuses a revoked invitation, and only that one', async () => {
    const { invitation, token } = await invite();
    const kept = await invite();
    const url = `/api/admin/invitations/${invitation.id}`;
    expect((await browser.send('DELETE', url)).statusCode).toBe(204);
    expect((await browser.send('DELETE', url)).statusCode).toBe(404);
    await expectInvalid(token);
    expect((await signUp(kept.token)).statusCode).toBe(201);
  });

  it('refuses an expired invitation, removed when the next one is created', async () => {
    const { token } = await invite();
    vi.setSystemTime(Date.now() + invitationLifetime - 1);
    expect((await check(token)).statusCode).toBe(200);
    vi.setSystemTime(Date.now() + 1);
    await expectInvalid(token);
    expect(await list()).toEqual([]);
    await invite();
    expect(server.database.db.select().from(schema.invitation).all()).toHaveLength(1);
  });

  it.each(['', 'unknown'])('refuses the token "%s"', (token) => expectInvalid(token));

  it('keeps the invitation when the address or the password is refused', async () => {
    const { token } = await invite();
    const taken = await signUp(token, { ...guest, email: admin.email });
    expect(taken.statusCode).toBe(409);
    expect(taken.json()).toMatchObject({ code: 'email_taken' });
    expect((await signUp(token, { ...guest, password: 'short' })).statusCode).toBe(400);
    expect((await signUp(token)).statusCode).toBe(201);
  });

  it('limits the number of addresses tried with a link', async () => {
    const { token } = await invite();
    const codes = [];
    for (let index = 0; index < 11; index += 1) {
      codes.push((await signUp(token, { ...guest, email: admin.email })).statusCode);
    }
    expect(codes).toEqual([...Array<number>(10).fill(409), 429]);
  });
});
