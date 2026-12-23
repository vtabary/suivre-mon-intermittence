import type { ErrorCode } from '@smi/schemas';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, describeError, send } from './api';

const answerWith = (response: Response) => {
  vi.stubGlobal('fetch', () => Promise.resolve(response));
};

describe('send', () => {
  it('reports the reason given by the server', async () => {
    answerWith(Response.json({ code: 'too_many_attempts' }, { status: 429 }));
    const error: unknown = await send('/api/session').catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'too_many_attempts' });
  });

  it.each([
    ['a page of a proxy', () => new Response('<h1>Bad gateway</h1>', { status: 502 })],
    ['an unknown code', () => Response.json({ code: 'other' }, { status: 500 })],
  ])('reports %s as an unexpected answer', async (_, response) => {
    answerWith(response());
    const error: unknown = await send('/api/session').catch((reason: unknown) => reason);
    expect(error).not.toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ message: expect.stringMatching(/Unexpected answer/) as string });
  });

  it.each([
    ['without a signal', {}],
    ['with the signal of a query', { signal: new AbortController().signal }],
  ])('gives up after 10 seconds, %s', async (_, options) => {
    const limit = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(limit.signal);
    // Never answers: only its signal can end the request.
    vi.stubGlobal(
      'fetch',
      (_path: string, { signal }: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            reject(signal.reason as Error);
          });
        }),
    );
    const result = send('/api/session', options);
    limit.abort(new DOMException('Too slow', 'TimeoutError'));
    await expect(result).rejects.toMatchObject({ name: 'TimeoutError' });
    expect(timeout).toHaveBeenCalledWith(10_000);
  });
});

describe('describeError', () => {
  it.each<[ErrorCode, string]>([
    ['invalid_request', 'Vérifiez votre saisie'],
    ['unauthenticated', 'Reconnectez-vous'],
    ['cross_origin', 'configuration du proxy'],
    ['setup_already_done', 'existe déjà'],
    ['invalid_credentials', 'e-mail ou mot de passe incorrect'],
    ['wrong_password', 'mot de passe actuel'],
    ['too_many_attempts', 'Trop de tentatives'],
  ])('explains %s', (code, text) => {
    expect(describeError(new ApiError(code))).toContain(text);
  });

  it('stays general for any other failure', () => {
    const general = 'Le serveur n’a pas pu répondre. Réessayez dans un instant.';
    expect(describeError(new TypeError('Failed to fetch'))).toBe(general);
    expect(describeError(new ApiError('not_found'))).toBe(general);
  });
});
