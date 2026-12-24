import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from './query-client';
import { sessionQuery, setSession, type SessionState } from './session';

const signedInAs = (id: string): SessionState => ({
  status: 'signed-in',
  account: { id, email: `${id}@example.org`, role: 'member', emailConfirmed: true },
});
const signedOut: SessionState = { status: 'signed-out' };
const privateKey = ['account', 'sessions'];

// Before the imports: the client of Better Auth keeps the `fetch` that it finds.
const fetchMock = vi.hoisted(() => {
  const mock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', mock);
  return mock;
});

const serverAnswers = (id: string) => {
  const user = { id, email: `${id}@example.org`, role: 'member', emailVerified: true };
  fetchMock.mockResolvedValue(Response.json({ session: {}, user }));
};

let client: ReturnType<typeof createQueryClient>;

beforeEach(() => {
  client = createQueryClient();
  setSession(client, signedInAs('camille'));
  client.setQueryData(privateKey, 'private data');
});

describe('data of the previous account', () => {
  it.each([
    ['another account signs in', signedInAs('dominique')],
    ['nobody is signed in any more', signedOut],
  ])('is forgotten when %s', (_, next) => {
    setSession(client, next);
    expect(client.getQueryData(privateKey)).toBeUndefined();
    expect(client.getQueryData(sessionQuery.queryKey)).toEqual(next);
  });

  it('is forgotten when the account was changed in another tab', async () => {
    const next = signedInAs('dominique');
    serverAnswers('dominique');
    await client.query(sessionQuery);
    expect(client.getQueryData(privateKey)).toBeUndefined();
    expect(client.getQueryData(sessionQuery.queryKey)).toEqual(next);
  });

  it('keeps waiting for a code when the window comes back to the front', async () => {
    setSession(client, { status: 'two-factor-required' });
    fetchMock.mockResolvedValue(Response.json(null));
    await client.query(sessionQuery);
    expect(client.getQueryData(sessionQuery.queryKey)?.status).toBe('two-factor-required');
  });

  it('is kept while the account stays the same', async () => {
    serverAnswers('camille');
    await client.query(sessionQuery);
    expect(client.getQueryData(privateKey)).toBe('private data');
  });
});
