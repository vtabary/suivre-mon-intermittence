import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

/** Routes that answer without a session. Adding one here must be a deliberate choice. */
const publicRoutes = [
  'GET /api/auth/get-session',
  'GET /api/auth/passkey/generate-authenticate-options',
  'GET /api/captcha',
  'GET /api/health',
  'GET /api/legal-notice',
  'GET /api/oidc/callback',
  'GET /api/sign-in-options',
  'POST /api/auth/passkey/verify-authentication',
  'POST /api/auth/request-password-reset',
  'POST /api/auth/reset-password',
  'POST /api/auth/sign-in/email',
  'POST /api/auth/sign-in/social',
  'POST /api/auth/sign-out',
  'POST /api/auth/sign-up/email',
  'POST /api/auth/two-factor/verify-backup-code',
  'POST /api/auth/two-factor/verify-totp',
  'POST /api/invitations/check',
  'POST /api/password-resets/check',
];

let server: TestServer;

beforeEach(async () => {
  // Every optional feature is on, so that all the routes exist. Nothing contacts the provider.
  server = await createTestServer({
    passkeys: { domain: 'smi.example.org', origin: 'https://smi.example.org' },
    oidc: {
      issuer: 'http://127.0.0.1:1',
      clientId: 'client',
      clientSecret: 'secret',
      label: 'Provider',
      redirectUri: 'https://smi.example.org/api/oidc/callback',
    },
  });
  await server.setup();
});
afterEach(() => server.close());

/** Reads the routes from the server itself, so that a new one cannot be forgotten. */
function listRoutes(app: FastifyInstance): string[] {
  const parents: string[] = [];
  return app
    .printRoutes({ commonPrefix: false })
    .trimEnd()
    .split('\n')
    .flatMap((line) => {
      const [, indent = '', path = '', methods = ''] =
        /^([│ ]*)[├└]── (\S+) \((.+)\)$/.exec(line) ?? [];
      if (path === '') throw new Error(`Unexpected route: ${line}`);
      // Each level of the tree is 4 characters wide.
      const depth = indent.length / 4;
      const url = (parents[depth - 1] ?? '') + path;
      parents[depth] = url;
      return methods
        .split(', ')
        .filter((method) => method !== 'HEAD')
        .map((method) => `${method} ${url}`);
    });
}

/** Returns the routes that refuse this browser with the given code. */
async function listRefused(browser: TestBrowser, routes: string[], code: string) {
  const refused: string[] = [];
  for (const route of routes) {
    const [method, url = ''] = route.split(' ');
    const response = await browser.send(
      method as Parameters<TestBrowser['send']>[0],
      url.replace(':id', 'unknown'),
    );
    if (response.body.includes(`"code":"${code}"`)) refused.push(route);
  }
  return refused;
}

it('opens only the expected routes to visitors', async () => {
  const routes = listRoutes(server.app);
  const refused = await listRefused(server.browser(), routes, 'UNAUTHORIZED');
  expect(routes.filter((route) => !refused.includes(route)).sort()).toEqual(publicRoutes);
});

it('refuses every route of the administrator to the other accounts', async () => {
  const member = await server.addMember({
    email: 'member@example.org',
    password: 'another password',
  });
  const routes = listRoutes(server.app).filter((route) => route.includes('/admin/'));
  expect(routes).toContain('DELETE /api/admin/accounts/:id/second-factors');
  expect(await listRefused(member, routes, 'FORBIDDEN')).toEqual(routes);
});
