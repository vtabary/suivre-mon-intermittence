import { afterEach, expect, it } from 'vitest';
import { createTestServer, type TestServer } from './test-server.ts';

let server: TestServer;
afterEach(() => server.close());

const readOptions = async () => {
  const response = await server.browser().send('GET', '/api/sign-in-options');
  return {
    matomo: response.json<{ matomo: unknown }>().matomo,
    policy: String(response.headers['content-security-policy']).split(';'),
  };
};

it('contacts no other website by default', async () => {
  server = await createTestServer();
  const { matomo, policy } = await readOptions();
  expect(matomo).toBeNull();
  expect(policy.some((rule) => rule.startsWith('connect-src'))).toBe(false);
});

it('lets the pages send the visits to Matomo, but not run its script', async () => {
  const config = { endpoint: 'https://stats.example.org/matomo.php', siteId: 3 };
  server = await createTestServer({ matomo: config });
  const { matomo, policy } = await readOptions();
  expect(matomo).toEqual(config);
  expect(policy).toContain("connect-src 'self' https://stats.example.org/matomo.php");
  expect(policy.some((rule) => rule.startsWith('script-src'))).toBe(false);
});
