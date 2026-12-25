import { schema } from '@smi/db';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { admin, createTestServer, type TestServer } from '../test-server.ts';
import { sessionLifetime } from './auth.ts';

let server: TestServer;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  server = await createTestServer();
});
afterEach(async () => {
  vi.useRealTimers();
  await server.close();
});

const storedIds = async () =>
  (await server.database.db.select({ id: schema.session.id }).from(schema.session)).map(
    ({ id }) => id,
  );

it('removes expired sessions from the database at the next sign-in, and only them', async () => {
  await server.setup();
  const [expired] = await storedIds();
  vi.setSystemTime(Date.now() + sessionLifetime / 2);
  await server.browser().auth('/sign-in/email', admin);
  const valid = (await storedIds()).filter((id) => id !== expired);
  expect(valid).toHaveLength(1);

  vi.setSystemTime(Date.now() + sessionLifetime / 2);
  await server.browser().auth('/sign-in/email', admin);
  const remaining = await storedIds();
  expect(remaining).toHaveLength(2);
  expect(remaining).not.toContain(expired);
  expect(remaining).toContain(valid[0]);
});
