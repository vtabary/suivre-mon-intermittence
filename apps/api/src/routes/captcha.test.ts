import { createHash } from 'node:crypto';
import {
  captchaAttempt,
  captchaHeader,
  captchaProof,
  solvesCaptcha,
  type CaptchaChallenge,
} from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { challengeLifetime } from '../auth/captcha.ts';
import { admin, createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

let server: TestServer;
let browser: TestBrowser;

const forms = {
  '/sign-in/email': admin,
  '/sign-up/email': { name: '', email: 'guest@example.org', password: 'another password' },
  '/request-password-reset': { email: admin.email },
};

const setCaptcha = (captcha: boolean) =>
  browser.send('PUT', '/api/admin/settings', {
    openRegistration: true,
    openOidcRegistration: false,
    captcha,
  });

beforeEach(async () => {
  server = await createTestServer({ captchaDifficulty: 8 });
  browser = await server.setup();
  await setCaptcha(true);
});
afterEach(async () => {
  vi.useRealTimers();
  await server.close();
});

const readChallenge = async (from = server) =>
  (await from.browser().send('GET', '/api/captcha')).json<CaptchaChallenge>();

function solve({ challenge, puzzles, difficulty }: CaptchaChallenge): string {
  const solutions = Array.from({ length: puzzles }, (_, puzzle) => {
    let attempt = 0;
    const hash = () =>
      createHash('sha256')
        .update(captchaAttempt(challenge, puzzle, attempt))
        .digest();
    while (!solvesCaptcha(hash(), difficulty)) attempt += 1;
    return attempt;
  });
  return captchaProof(challenge, solutions);
}

const signIn = (proof?: string) =>
  server
    .browser()
    .auth(
      '/sign-in/email',
      admin,
      proof === undefined ? {} : { headers: { [captchaHeader]: proof } },
    );

async function expectRefused(proof?: string) {
  const response = await signIn(proof);
  expect(response.statusCode).toBe(403);
  expect(response.json()).toMatchObject({ code: 'CAPTCHA_REQUIRED' });
}

it('protects the public forms, only while the administrator wants it', async () => {
  for (const [path, body] of Object.entries(forms)) {
    const response = await server.browser().auth(path, body);
    expect(response.json(), path).toMatchObject({ code: 'CAPTCHA_REQUIRED' });
  }
  const options = await server.browser().send('GET', '/api/sign-in-options');
  expect(options.json()).toMatchObject({ captcha: true });

  await setCaptcha(false);
  expect((await signIn()).statusCode).toBe(200);
});

it('accepts a proof once', async () => {
  const proof = solve(await readChallenge());
  expect((await signIn(proof)).statusCode).toBe(200);
  await expectRefused(proof);
  // The same challenge, written differently.
  await expectRefused(proof.replace(':', '.x:'));
});

it('refuses a proof that is wrong, forged or incomplete', async () => {
  const work = await readChallenge();
  const { challenge, puzzles } = work;
  await expectRefused('');
  await expectRefused(captchaProof(challenge, Array<number>(puzzles).fill(0)));
  await expectRefused(captchaProof(challenge, []));
  const [, random = '', signature = ''] = challenge.split('.');
  const postponed = `${String(Date.now() + 2 * challengeLifetime)}.${random}.${signature}`;
  await expectRefused(solve({ ...work, challenge: postponed }));

  const other = await createTestServer({ captchaDifficulty: 8 });
  const foreign = solve(await readChallenge(other));
  await other.close();
  await expectRefused(foreign);
});

it('refuses a proof that comes too late', async () => {
  const proof = solve(await readChallenge());
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + challengeLifetime + 1 });
  await expectRefused(proof);
});

describe('with Turnstile', () => {
  const contacted = vi.fn<typeof fetch>();

  beforeEach(async () => {
    await server.close();
    server = await createTestServer({ turnstile: { siteKey: 'site', secretKey: 'secret' } });
    browser = await server.setup();
    await setCaptcha(true);
    contacted.mockReset();
    contacted.mockImplementation(() => Promise.resolve(Response.json({ success: true })));
    vi.stubGlobal('fetch', contacted);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('gives its public key, and allows it in the pages', async () => {
    const response = await server.browser().send('GET', '/api/captcha');
    expect(response.json()).toEqual({ turnstileSiteKey: 'site' });
    const policy = String(response.headers['content-security-policy']).split(';');
    expect(policy).toContain("script-src 'self' https://challenges.cloudflare.com");
    expect(policy).toContain('frame-src https://challenges.cloudflare.com');
  });

  it('has Cloudflare check the token', async () => {
    await expectRefused();
    await expectRefused('');
    expect(contacted).not.toHaveBeenCalled();

    expect((await signIn('token')).statusCode).toBe(200);
    expect(contacted).toHaveBeenCalledTimes(1);
    const [url, request] = contacted.mock.calls[0] ?? [];
    expect(url instanceof URL ? url.href : url).toBe(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
    );
    expect(JSON.parse(request?.body as string)).toMatchObject({
      secret: 'secret',
      response: 'token',
    });
  });

  it('refuses a token on every public form when Cloudflare does', async () => {
    contacted.mockImplementation(() => Promise.resolve(Response.json({ success: false })));
    for (const [path, body] of Object.entries(forms)) {
      const response = await server
        .browser()
        .auth(path, body, { headers: { [captchaHeader]: 'token' } });
      expect(response.json(), path).toMatchObject({ code: 'VERIFICATION_FAILED' });
    }
  });

  it('refuses the form when Cloudflare does not answer', async () => {
    contacted.mockRejectedValue(new Error('offline'));
    expect((await signIn('token')).statusCode).toBe(500);
  });

  it('contacts nobody while the captcha is off', async () => {
    await setCaptcha(false);
    expect((await signIn('token')).statusCode).toBe(200);
    expect(contacted).not.toHaveBeenCalled();
  });
});
