import { employerSchema } from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { admin, createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const other = { email: 'other@example.org', password: 'another password' };
let server: TestServer;
let browser: TestBrowser;

beforeEach(async () => {
  server = await createTestServer();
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
    const response = await change(admin.password, { revokeOtherSessions: true });
    expect(response.statusCode).toBe(200);

    expect(await browser.isSignedIn()).toBe(true);
    expect(await phone.isSignedIn()).toBe(false);
    expect(await stranger.isSignedIn()).toBe(true);
    expect(await (await signIn(admin)).isSignedIn()).toBe(false);
    expect(await (await signIn({ ...admin, password: newPassword })).isSignedIn()).toBe(true);
  });

  it('requires the current password', async () => {
    expect((await change('wrong')).statusCode).toBe(400);
    expect(await (await signIn(admin)).isSignedIn()).toBe(true);
  });

  it('applies the rules of new passwords', async () => {
    const response = await change(admin.password, { newPassword: 'short' });
    expect(response.json()).toMatchObject({ code: 'PASSWORD_TOO_SHORT' });
  });
});

describe('account deletion', () => {
  const { password } = other;

  /** Fills every table that holds personal data. */
  async function fill(from: TestBrowser) {
    const post = async (path: string, body: object) => {
      const response = await from.send('POST', path, body);
      expect(response.statusCode).toBe(201);
      return response;
    };
    const profile = { birthDate: '1990-01-01', alsaceMoselle: false, csgRate: 'standard' };
    expect((await from.send('PUT', '/api/profile', profile)).statusCode).toBe(200);
    const onboarding = { step: 'done', situation: 'current', trade: '10' };
    expect((await from.send('PUT', '/api/onboarding', onboarding)).statusCode).toBe(200);
    const employer = await post('/api/employers', { name: 'Théâtre', siret: null });
    await post('/api/contracts', {
      employerId: employerSchema.parse(employer.json()).id,
      label: '',
      annexe: '10',
      status: 'signed',
      startDate: '2026-06-01',
      endDate: '2026-06-01',
      entries: [
        { date: '2026-06-01', basis: 'day', hours: null, rehearsal: false, grossCents: null },
      ],
    });
    await post('/api/credited-periods', {
      kind: 'maternity',
      startDate: '2026-01-01',
      endDate: '2026-01-31',
      hours: null,
    });
    await post('/api/entitlements', {
      annexe: '10',
      contractEndDate: '2025-06-01',
      anniversaryDate: '2026-06-01',
      dailyAllowanceCents: null,
      paidLeaveWaitingDays: null,
      salaryWaitingDays: null,
      remainingDays: null,
      remainingOn: null,
    });
  }

  /** Counts the rows of each account, in all the tables that belong to accounts. */
  async function countRows(userId: string) {
    const { user, verification, ...tables } = server.tables;
    const { db } = server.database;
    const counts: Record<string, number> = {
      user: (await db.select().from(user)).filter(({ id }) => id === userId).length,
      verification: (await db.select().from(verification)).filter(({ value }) => value === userId)
        .length,
    };
    for (const [name, table] of Object.entries(tables)) {
      if (!('userId' in table)) continue;
      const rows = (await db.select().from(table)) as { userId: string }[];
      counts[name] = rows.filter((row) => row.userId === userId).length;
    }
    return counts;
  }

  it('deletes everything that belongs to the account, and nothing else', async () => {
    const member = await server.addMember(other);
    const id = (await member.user())?.id ?? '';
    const ownId = (await browser.user())?.id ?? '';
    await fill(member);
    await fill(browser);
    // Creates a pending link and an authenticator application.
    await browser.send('POST', `/api/admin/accounts/${id}/password-reset`);
    await member.auth('/two-factor/enable', { password });
    const phone = await signIn(other);
    const kept = await countRows(ownId);
    const { passkey, ...filled } = await countRows(id);
    expect(passkey).toBe(0);
    expect(Object.entries(filled).filter(([, count]) => count === 0)).toEqual([]);

    expect((await member.auth('/delete-user', { password })).statusCode).toBe(200);
    expect(member.cookie).toBeUndefined();
    expect(await phone.isSignedIn()).toBe(false);
    expect(Object.entries(await countRows(id)).filter(([, count]) => count > 0)).toEqual([]);
    expect(await countRows(ownId)).toEqual(kept);
    expect(await (await signIn(other)).isSignedIn()).toBe(false);
    // The address can be used again.
    expect(await (await server.addMember(other)).isSignedIn()).toBe(true);
  });

  it('requires the password, even after a recent sign-in', async () => {
    const member = await server.addMember(other);
    for (const body of [{}, { password: '' }, { password: 'wrong' }]) {
      const response = await member.auth('/delete-user', body);
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ code: 'INVALID_PASSWORD' });
    }
    expect(await member.isSignedIn()).toBe(true);
  });

  it('is refused to the administrator', async () => {
    const response = await browser.auth('/delete-user', { password: admin.password });
    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ code: 'ADMINISTRATOR_ACCOUNT' });
    expect(await browser.isSignedIn()).toBe(true);
  });

  it('requires a session', async () => {
    expect((await server.browser().auth('/delete-user', { password })).statusCode).toBe(401);
  });

  it('limits the attempts', async () => {
    const member = await server.addMember(other);
    const attempt = () =>
      member.auth('/delete-user', { password: 'wrong' }, { remoteAddress: '198.51.100.1' });
    for (let count = 0; count < 3; count += 1) expect((await attempt()).statusCode).toBe(400);
    expect((await attempt()).statusCode).toBe(429);
  });
});
