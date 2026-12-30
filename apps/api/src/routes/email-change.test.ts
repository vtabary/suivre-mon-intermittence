import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emailConfirmationLifetime } from '../email/emails.ts';
import {
  startTestMailServer,
  tokenIn,
  type ReceivedMessage,
  type TestMailServer,
} from '../test-mail-server.ts';
import { admin, createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const { password } = admin;
const newEmail = 'new@example.org';
const other = { email: 'other@example.org', password: 'another password' };
let server: TestServer;
let browser: TestBrowser;

const change = (body: object = {}, from = browser) =>
  from.auth('/change-email', { newEmail, password, ...body });

const canSignIn = async (email: string) =>
  (await server.browser().auth('/sign-in/email', { email, password })).statusCode === 200;

const setVerified = (emailVerified: boolean) =>
  server.database.db.update(server.tables.user).set({ emailVerified });

const countLinks = async () =>
  (await server.database.db.select().from(server.tables.verification)).length;

describe('without a mail server', () => {
  beforeEach(async () => {
    server = await createTestServer();
    browser = await server.setup();
  });
  afterEach(() => server.close());

  it.each([false, true])('changes the address at once (confirmed before: %s)', async (verified) => {
    await setVerified(verified);
    expect((await change({ newEmail: 'New@example.org' })).statusCode).toBe(200);
    expect(await browser.user()).toMatchObject({ email: newEmail, emailVerified: false });
    expect(await canSignIn(newEmail)).toBe(true);
    expect(await canSignIn(admin.email)).toBe(false);
  });

  it('only concerns the account that asks for it', async () => {
    const member = await server.addMember(other);
    expect((await change({ password: other.password }, member)).statusCode).toBe(200);
    expect(await member.user()).toMatchObject({ email: newEmail });
    expect(await browser.user()).toMatchObject({ email: admin.email });
  });

  it('requires the password', async () => {
    for (const wrong of [undefined, '', 'wrong']) {
      const response = await change({ password: wrong });
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ code: 'INVALID_PASSWORD' });
    }
    expect(await browser.user()).toMatchObject({ email: admin.email });
  });

  it('requires a recent sign-in when there is no password', async () => {
    const { account, session } = server.tables;
    const { db } = server.database;
    await db.update(account).set({ providerId: 'oidc' });
    await db.update(session).set({ createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000) });
    const refused = await change({ password: undefined });
    expect(refused.json()).toMatchObject({ code: 'SESSION_NOT_FRESH' });
    await db.update(session).set({ createdAt: new Date() });
    expect((await change({ password: undefined })).statusCode).toBe(200);
  });

  it('refuses an address that is invalid, unchanged or taken', async () => {
    await server.addMember(other);
    await setVerified(true);
    for (const [email, code] of [
      ['nothing', 'INVALID_EMAIL'],
      ['Admin@example.org', 'EMAIL_UNCHANGED'],
      ['Other@example.org', 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'],
    ]) {
      expect((await change({ newEmail: email })).json()).toMatchObject({ code });
    }
    expect(await browser.user()).toMatchObject({ email: admin.email, emailVerified: true });
  });

  it('requires a session', async () => {
    expect((await change({}, server.browser())).statusCode).toBe(401);
  });

  it('limits the attempts', async () => {
    const attempt = () =>
      browser.auth(
        '/change-email',
        { newEmail, password: 'wrong' },
        { remoteAddress: '198.51.100.1' },
      );
    for (let count = 0; count < 3; count += 1) expect((await attempt()).statusCode).toBe(400);
    expect((await attempt()).statusCode).toBe(429);
  });

  it('cancels the links that reset the password', async () => {
    const member = await server.addMember(other);
    const id = (await member.user())?.id ?? '';
    await browser.send('POST', `/api/admin/accounts/${id}/password-reset`);
    expect(await countLinks()).toBe(1);
    await change({ password: other.password }, member);
    expect(await countLinks()).toBe(0);
  });
});

describe('with a mail server', () => {
  const link = /nouvelle adresse/;
  const alert = /a été changée/;
  let mail: TestMailServer;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    mail = await startTestMailServer();
    server = await createTestServer({ email: mail.config });
    browser = await server.setup();
  });
  afterEach(async () => {
    vi.useRealTimers();
    await server.close();
    await mail.close();
  });

  const received = (subject: RegExp, to: string): Promise<ReceivedMessage> =>
    vi.waitFor(() => {
      const found = mail.messages.find((m) => subject.test(m.subject) && m.to === to);
      expect(found).toBeDefined();
      return found as ReceivedMessage;
    });

  const open = (token: string, from = browser) =>
    from.auth(`/verify-email?token=${encodeURIComponent(token)}`);

  /** Closing the server waits for the messages being sent. */
  const subjectsSent = async () => {
    await server.app.close();
    return mail.messages.map(({ subject }) => subject);
  };

  it('changes the address once the link is opened, then warns the previous one', async () => {
    await setVerified(true);
    expect((await change()).statusCode).toBe(200);
    const message = await received(link, newEmail);
    expect(message.text).toContain('https://smi.example.org/confirmation#');
    expect(await browser.user()).toMatchObject({ email: admin.email, emailVerified: true });
    // This link is in the previous mailbox.
    await server.browser().auth('/request-password-reset', { email: admin.email });
    await received(/nouveau mot de passe/, admin.email);
    expect(await countLinks()).toBe(1);

    expect((await open(tokenIn(message))).statusCode).toBe(200);
    expect(await browser.user()).toMatchObject({ email: newEmail, emailVerified: true });
    expect(await canSignIn(newEmail)).toBe(true);
    expect(await countLinks()).toBe(0);
    await received(alert, admin.email);
    expect((await open(tokenIn(message))).json()).toMatchObject({ code: 'INVALID_TOKEN' });
  });

  it('confirms the new address, but does not write to one that never was', async () => {
    const previous = tokenIn(await received(/Confirmez/, admin.email));
    await change();
    await open(tokenIn(await received(link, newEmail)));
    expect(await browser.user()).toMatchObject({ email: newEmail, emailVerified: true });
    expect((await open(previous)).json()).toMatchObject({ code: 'INVALID_TOKEN' });
    expect((await subjectsSent()).filter((subject) => alert.test(subject))).toEqual([]);
  });

  it('refuses the link to anyone else, and once it has expired', async () => {
    const member = await server.addMember(other);
    await change();
    const token = tokenIn(await received(link, newEmail));
    expect((await open(token, server.browser())).statusCode).toBe(401);
    expect((await open(token, member)).json()).toMatchObject({ code: 'INVALID_TOKEN' });
    vi.setSystemTime(Date.now() + emailConfirmationLifetime + 1000);
    expect((await open(token)).json()).toMatchObject({ code: 'TOKEN_EXPIRED' });
    expect(await browser.user()).toMatchObject({ email: admin.email });
  });

  it('refuses the link when the address was taken in the meantime', async () => {
    await change();
    const token = tokenIn(await received(link, newEmail));
    await server.addMember({ ...other, email: newEmail });
    expect((await open(token)).json()).toMatchObject({
      code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
    });
  });

  it('answers the same for an address that is taken, without writing to it', async () => {
    await server.addMember(other);
    const taken = await change({ newEmail: other.email });
    const free = await change();
    expect([taken.statusCode, taken.body]).toEqual([free.statusCode, free.body]);
    await received(link, newEmail);
    expect((await subjectsSent()).filter((subject) => link.test(subject))).toHaveLength(1);
  });

  it('limits the messages per account', async () => {
    for (let count = 0; count < 5; count += 1) expect((await change()).statusCode).toBe(200);
    expect((await change()).json()).toMatchObject({ code: 'TOO_MANY_EMAIL_CHANGES' });
    vi.setSystemTime(Date.now() + 60 * 60 * 1000 + 1);
    expect((await change()).statusCode).toBe(200);
  });
});
