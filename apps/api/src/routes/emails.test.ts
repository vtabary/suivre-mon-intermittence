import { createdInvitationSchema, createdPasswordResetSchema } from '@smi/schemas';
import type { InjectOptions, LightMyRequestResponse } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emailConfirmationLifetime, emailedPasswordResetLifetime } from '../email/emails.ts';
import {
  startTestMailServer,
  tokenIn,
  type ReceivedMessage,
  type TestMailServer,
} from '../test-mail-server.ts';
import { admin, createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const guest = { email: 'guest@example.org', password: 'another password' };
const newPassword = 'a brand new password';
let mail: TestMailServer;
let server: TestServer;
let logs: string;
let administrator: TestBrowser;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  mail = await startTestMailServer();
  logs = '';
  const stream = { write: (line: string) => void (logs += line) };
  server = await createTestServer({ email: mail.config, logger: { level: 'trace', stream } });
  administrator = await server.setup();
});
afterEach(async () => {
  vi.useRealTimers();
  await server.close();
  await mail.close();
});

/** Waits for a message that is sent after the answer. */
const received = (subject: RegExp, to: string, count = 1): Promise<ReceivedMessage> =>
  vi.waitFor(() => {
    const found = mail.messages.filter((m) => subject.test(m.subject) && m.to === to);
    expect(found).toHaveLength(count);
    return found.at(-1) as ReceivedMessage;
  });

const confirmation = /Confirmez/;
const reset = /nouveau mot de passe/;
const alert = /a été changé/;

const isConfirmed = async (email: string) =>
  (await server.database.db.select().from(server.tables.user)).find((user) => user.email === email)
    ?.emailVerified;

const confirm = (from: TestBrowser, token: string) =>
  from.auth(`/verify-email?token=${encodeURIComponent(token)}`);

const invite = async (body: object) =>
  createdInvitationSchema.parse(
    (await administrator.send('POST', '/api/admin/invitations', { label: '', ...body })).json(),
  );

/** Creates an account from an invitation sent to its address, which confirms it. */
async function signUp(invited: string | undefined = guest.email): Promise<TestBrowser> {
  const { token } = await invite({ email: invited });
  const browser = server.browser();
  expect((await browser.signUp(guest, token)).statusCode).toBe(200);
  return browser;
}

const forget = (email: string, options?: InjectOptions) =>
  server.browser().auth('/request-password-reset', { email }, options);

const choose = (token: string, password = newPassword) =>
  server.browser().auth('/reset-password', { token, newPassword: password });

/** Closing the server waits for the messages being sent. */
async function expectNothingElse(count: number) {
  await server.app.close();
  expect(mail.messages).toHaveLength(count);
}

describe('settings of the mail server', () => {
  it('are shown to the administrator without the password, and can be tested', async () => {
    const response = await administrator.send('GET', '/api/admin/email');
    const { host, port, security, from, publicUrl } = mail.config;
    expect(response.json()).toEqual({ host, port, security, user: 'smi', from, publicUrl });
    expect((await administrator.send('POST', '/api/admin/email/test')).statusCode).toBe(204);
    expect(await received(/essai/, admin.email)).toMatchObject({ from: 'smi@example.org' });
  });

  it('are closed to visitors and to other accounts', async () => {
    const member = await signUp();
    const count = mail.messages.length;
    for (const [from, status] of [
      [server.browser(), 401],
      [member, 403],
    ] as const) {
      expect((await from.send('GET', '/api/admin/email')).statusCode).toBe(status);
      expect((await from.send('POST', '/api/admin/email/test')).statusCode).toBe(status);
    }
    await expectNothingElse(count);
  });
});

describe('confirmation of an address', () => {
  it('is asked for when an account is created', async () => {
    const message = await received(confirmation, admin.email);
    expect(message.text).toContain('https://smi.example.org/confirmation#');
    expect(await isConfirmed(admin.email)).toBe(false);
    const token = tokenIn(message);
    expect(message.html).toContain(`href="https://smi.example.org/confirmation#${token}"`);
    expect((await confirm(administrator, token)).statusCode).toBe(200);
    expect(await administrator.user()).toMatchObject({ emailVerified: true });
  });

  it('is refused to anyone who is not signed in to the account', async () => {
    const token = tokenIn(await received(confirmation, admin.email));
    const member = await signUp();
    expect((await confirm(server.browser(), token)).statusCode).toBe(401);
    expect((await confirm(member, token)).json()).toMatchObject({
      code: 'INVALID_TOKEN',
    });
    expect(await isConfirmed(admin.email)).toBe(false);
  });

  it('expires, and can be asked for again', async () => {
    const token = tokenIn(await received(confirmation, admin.email));
    vi.setSystemTime(Date.now() + emailConfirmationLifetime + 1000);
    expect((await confirm(administrator, token)).json()).toMatchObject({ code: 'TOKEN_EXPIRED' });

    const ask = () => administrator.auth('/send-verification-email', { email: admin.email });
    expect((await ask()).statusCode).toBe(200);
    const newer = tokenIn(await received(confirmation, admin.email, 2));
    expect((await confirm(administrator, newer)).statusCode).toBe(200);
    await expectNothingElse(2);
  });
});

describe('before the address is confirmed', () => {
  const answerOf = async (from: TestBrowser, path: string) => {
    const response = await from.send('GET', path);
    return [response.statusCode, response.json<{ code?: string }>().code];
  };
  const refused = [403, 'EMAIL_NOT_CONFIRMED'];

  it('closes the application to a member, until the link is opened', async () => {
    const member = await signUp('other@example.org');
    for (const path of ['/api/contracts', '/api/profile', '/api/auth/list-sessions']) {
      expect(await answerOf(member, path)).toEqual(refused);
    }
    const body = { currentPassword: guest.password, newPassword };
    expect((await member.auth('/change-password', body)).statusCode).toBe(403);

    const token = tokenIn(await received(confirmation, guest.email));
    expect((await confirm(member, token)).statusCode).toBe(200);
    expect((await member.send('GET', '/api/contracts')).statusCode).toBe(200);
  });

  it('still lets a member ask for a link, correct the address and sign out', async () => {
    const member = await signUp('other@example.org');
    await received(confirmation, guest.email);
    await member.auth('/send-verification-email', { email: guest.email });
    await received(confirmation, guest.email, 2);

    expect(await member.isSignedIn()).toBe(true);
    const newEmail = 'corrected@example.org';
    const change = { newEmail, password: guest.password };
    expect((await member.auth('/change-email', change)).statusCode).toBe(200);
    expect(await answerOf(member, '/api/contracts')).toEqual(refused);
    await confirm(member, tokenIn(await received(/nouvelle adresse/, newEmail)));
    expect((await member.send('GET', '/api/contracts')).statusCode).toBe(200);
    expect((await member.auth('/sign-out', {})).statusCode).toBe(200);
  });

  it('leaves the application open to the administrator, who repairs the mail server', async () => {
    expect(await isConfirmed(admin.email)).toBe(false);
    for (const path of ['/api/contracts', '/api/admin/email']) {
      expect((await administrator.send('GET', path)).statusCode).toBe(200);
    }
  });
});

describe('invitation by e-mail', () => {
  it('confirms the address that received it', async () => {
    const { invitation, token } = await invite({ label: 'Camille', email: 'Guest@example.org' });
    expect(invitation).toMatchObject({ label: 'Camille', email: guest.email });
    const message = await received(/invitation/, guest.email);
    expect(message.text).toContain(`https://smi.example.org/invitation#${token}`);
    const check = await server.browser().send('POST', '/api/invitations/check', { token });
    expect(check.json()).toMatchObject({ email: guest.email });

    await server.browser().signUp(guest, token);
    expect(await isConfirmed(guest.email)).toBe(true);
    await received(confirmation, admin.email);
    await expectNothingElse(2);
  });

  it('confirms nothing when the guest uses another address', async () => {
    await signUp('other@example.org');
    expect(await isConfirmed(guest.email)).toBe(false);
    await received(confirmation, guest.email);
  });

  it('leaves a link to hand over when the message is refused', async () => {
    mail.refuseMessages = true;
    const { invitation, token } = await invite({ email: guest.email });
    expect(invitation.email).toBeNull();
    expect((await server.browser().signUp(guest, token)).statusCode).toBe(200);
    expect(await isConfirmed(guest.email)).toBe(false);
  });
});

describe('forgotten password', () => {
  it('sends a link to a confirmed address, which works once', async () => {
    const phone = await signUp();
    expect((await forget('Guest@example.org')).statusCode).toBe(200);
    const message = await received(reset, guest.email);
    expect(message.text).toContain('https://smi.example.org/nouveau-mot-de-passe#');
    const token = tokenIn(message);
    expect((await choose(token)).statusCode).toBe(200);
    expect(await phone.isSignedIn()).toBe(false);
    expect((await choose(token)).statusCode).toBe(400);
    await received(alert, guest.email);
  });

  it('also works for the administrator', async () => {
    await confirm(administrator, tokenIn(await received(confirmation, admin.email)));
    await forget(admin.email);
    expect((await choose(tokenIn(await received(reset, admin.email)))).statusCode).toBe(200);
  });

  it('answers the same for an address that is unknown, not confirmed or disabled', async () => {
    await signUp();
    await received(confirmation, admin.email);
    const id = (await server.database.db.select().from(server.tables.user)).find(
      ({ email }) => email === guest.email,
    )?.id;
    await administrator.auth('/admin/ban-user', { userId: id });
    const count = mail.messages.length;
    const answers = [];
    for (const email of ['unknown@example.org', admin.email, guest.email]) {
      const { statusCode, body } = await forget(email);
      answers.push(`${String(statusCode)} ${body}`);
    }
    expect(new Set(answers).size).toBe(1);
    await expectNothingElse(count);
  });

  it('does not build the link from the request', async () => {
    await signUp();
    const headers = { host: 'evil.example', 'x-forwarded-host': 'evil.example' };
    expect((await forget(guest.email, { headers })).statusCode).toBe(200);
    const { text } = await received(reset, guest.email);
    expect(text).toContain('https://smi.example.org/');
    expect(text).not.toContain('evil');
  });

  it('expires', async () => {
    await signUp();
    await forget(guest.email);
    const token = tokenIn(await received(reset, guest.email));
    vi.setSystemTime(Date.now() + emailedPasswordResetLifetime + 1);
    expect((await choose(token)).statusCode).toBe(400);
  });

  it('keeps the previous links until one of them is used', async () => {
    await signUp();
    await forget(guest.email);
    const first = tokenIn(await received(reset, guest.email));
    await forget(guest.email);
    const second = tokenIn(await received(reset, guest.email, 2));
    expect((await choose(first)).statusCode).toBe(200);
    expect((await choose(second)).statusCode).toBe(400);
  });

  it('limits the messages per account, without saying it', async () => {
    await signUp();
    await received(confirmation, admin.email);
    const codes = [];
    for (let index = 0; index < 5; index += 1) codes.push((await forget(guest.email)).statusCode);
    expect(codes).toEqual([200, 200, 200, 200, 200]);
    await received(reset, guest.email, 3);
    // With the invitation and the confirmation of the administrator.
    await expectNothingElse(5);
  });
});

describe('alert', () => {
  const change = (browser: TestBrowser, currentPassword: string) =>
    browser.auth('/change-password', { currentPassword, newPassword });

  it('is sent when the password changes, and not when the change is refused', async () => {
    const member = await signUp();
    expect((await change(member, 'wrong')).statusCode).toBe(400);
    expect((await change(member, guest.password)).statusCode).toBe(200);
    await received(alert, guest.email);
  });

  it('is sent when a link of the administrator is used', async () => {
    await signUp();
    const id = (await server.database.db.select().from(server.tables.user))[1]?.id ?? '';
    const response = await administrator.send('POST', `/api/admin/accounts/${id}/password-reset`);
    await choose(createdPasswordResetSchema.parse(response.json()).token);
    await received(alert, guest.email);
  });

  it('is not sent to an address that is not confirmed', async () => {
    await received(confirmation, admin.email);
    expect((await change(administrator, admin.password)).statusCode).toBe(200);
    await expectNothingElse(1);
  });
});

describe('failure of the mail server', () => {
  const sendTest = () => administrator.send('POST', '/api/admin/email/test');
  const sendConfirmation = () =>
    administrator.auth('/send-verification-email', { email: admin.email });

  const expectNotSent = async (send: () => Promise<LightMyRequestResponse>) => {
    const response = await send();
    expect(response.statusCode).toBe(502);
    expect(response.json()).toMatchObject({ code: 'EMAIL_NOT_SENT' });
  };

  it('is reported, and blocks nothing else', async () => {
    const member = await signUp();
    await mail.close();
    await expectNotSent(sendTest);
    await expectNotSent(sendConfirmation);
    expect((await forget(guest.email)).statusCode).toBe(200);
    expect((await invite({ email: 'other@example.org' })).token).not.toBe('');
    const body = { currentPassword: guest.password, newPassword };
    expect((await member.auth('/change-password', body)).statusCode).toBe(200);
    await vi.waitFor(() => {
      expect(logs).toContain('ECONNREFUSED');
    });
  });

  it('leaves no token and no password in the logs', async () => {
    const token = tokenIn(await received(confirmation, admin.email));
    await confirm(administrator, `${token}x`);
    mail.refuseMessages = true;
    const { token: refused } = await invite({ email: guest.email });
    await expectNotSent(sendConfirmation);
    expect(logs).toContain('An e-mail could not be sent');
    expect(logs).not.toContain('Refused');
    await expectNotSent(sendTest);
    expect(logs).toContain('Refused: Bonjour');
    for (const secret of [token, refused, mail.config.credentials?.password ?? '']) {
      expect(logs).not.toContain(secret);
    }
  });
});

it('refuses to send without a mail server, and still confirms nothing by itself', async () => {
  const plain = await createTestServer();
  const browser = await plain.setup();
  try {
    expect((await browser.send('GET', '/api/admin/email')).json()).toBeNull();
    for (const response of [
      await browser.send('POST', '/api/admin/email/test'),
      await browser.send('POST', '/api/admin/invitations', { label: '', email: guest.email }),
    ]) {
      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ code: 'EMAIL_UNAVAILABLE' });
    }
    for (const path of ['/send-verification-email', '/request-password-reset']) {
      expect((await browser.auth(path, { email: admin.email })).statusCode).toBe(400);
    }
    expect((await browser.send('GET', '/api/admin/invitations')).json()).toEqual([]);
    expect(await browser.user()).toMatchObject({ emailVerified: false });
    const member = await plain.addMember(guest);
    expect(await member.user()).toMatchObject({ emailVerified: false });
    expect((await member.send('GET', '/api/contracts')).statusCode).toBe(200);
  } finally {
    await plain.close();
  }
});
