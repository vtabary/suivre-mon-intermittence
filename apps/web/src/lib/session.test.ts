import type { SessionState } from '@smi/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from './query-client';
import { sessionQuery, setSession } from './session';

const signedInAs = (id: string): SessionState => ({
  status: 'signed-in',
  account: { id, email: `${id}@example.org`, role: 'member', emailConfirmed: true },
});
const signedOut: SessionState = { status: 'signed-out' };
const privateKey = ['account', 'sessions'];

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
    vi.stubGlobal('fetch', () => Promise.resolve(Response.json(next)));
    await client.query(sessionQuery);
    expect(client.getQueryData(privateKey)).toBeUndefined();
    expect(client.getQueryData(sessionQuery.queryKey)).toEqual(next);
  });

  it('is kept while the account stays the same', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(Response.json(signedInAs('camille'))));
    await client.query(sessionQuery);
    expect(client.getQueryData(privateKey)).toBe('private data');
  });
});
