import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './api';
import { createQueryClient } from './query-client';
import { sessionQuery, setSession } from './session';

function failingQuery(error: Error) {
  const client = createQueryClient();
  setSession(client, {
    status: 'signed-in',
    account: { id: '1', email: 'camille@example.org', role: 'admin', emailConfirmed: true },
  });
  const queryFn = vi.fn(() => Promise.reject(error));
  const result = client.query({
    queryKey: ['test'],
    queryFn,
    // `query` never retries unless asked to: use the rule of the application.
    retry: client.getDefaultOptions().queries?.retry ?? false,
    retryDelay: 0,
  });
  return { client, queryFn, result };
}

describe('failed query', () => {
  it('is tried again once when the server does not answer', async () => {
    const error = new TypeError('Failed to fetch');
    const { queryFn, result } = failingQuery(error);
    await expect(result).rejects.toBe(error);
    expect(queryFn).toHaveBeenCalledTimes(2);
  });

  it('is not tried again when the server explains its refusal', async () => {
    const error = new ApiError('not_found');
    const { client, queryFn, result } = failingQuery(error);
    await expect(result).rejects.toBe(error);
    expect(queryFn).toHaveBeenCalledTimes(1);
    expect(client.getQueryData(sessionQuery.queryKey)?.status).toBe('signed-in');
  });

  it('signs out when the session has ended', async () => {
    const { client, result } = failingQuery(new ApiError('unauthenticated'));
    await expect(result).rejects.toThrow();
    expect(client.getQueryData(sessionQuery.queryKey)).toEqual({ status: 'signed-out' });
  });
});
