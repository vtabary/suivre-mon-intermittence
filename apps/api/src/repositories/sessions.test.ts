import { schema } from '@smi/db';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { admin, createTestServer, type TestServer } from '../test-server.ts';
import { sessionLifetime } from './sessions.ts';

let server: TestServer;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  server = createTestServer();
});
afterEach(async () => {
  vi.useRealTimers();
  await server.close();
});

const storedIds = () =>
  server.database.db
    .select({ id: schema.session.id })
    .from(schema.session)
    .all()
    .map(({ id }) => id);

it('removes expired sessions from the database at the next sign-in, and only them', async () => {
  await server.setup();
  const [expired] = storedIds();
  vi.setSystemTime(Date.now() + sessionLifetime / 2);
  await server.browser().send('POST', '/api/session', admin);
  const valid = storedIds().filter((id) => id !== expired);
  expect(valid).toHaveLength(1);

  vi.setSystemTime(Date.now() + sessionLifetime / 2);
  await server.browser().send('POST', '/api/session', admin);
  const remaining = storedIds();
  expect(remaining).toHaveLength(2);
  expect(remaining).not.toContain(expired);
  expect(remaining).toContain(valid[0]);
});
