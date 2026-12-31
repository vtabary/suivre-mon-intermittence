import { createHash } from 'node:crypto';
import { captchaAttempt, solvesCaptcha } from '@smi/schemas';
import { expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { solveCaptcha, withCaptcha } from '@/lib/captcha';
import { askTurnstile } from '@/lib/turnstile';

vi.mock('@/lib/turnstile');

const work = { challenge: 'challenge', puzzles: 3, difficulty: 10 };

it('solves every puzzle of a challenge', async () => {
  const [challenge, solutions = ''] = (await solveCaptcha(work)).split(':');
  expect(challenge).toBe(work.challenge);
  const attempts = solutions.split(',').map(Number);
  expect(attempts).toHaveLength(work.puzzles);
  for (const [puzzle, attempt] of attempts.entries()) {
    const text = captchaAttempt(work.challenge, puzzle, attempt);
    const hash = createHash('sha256').update(text).digest();
    expect(solvesCaptcha(hash, work.difficulty)).toBe(true);
  }
});

it('lets the page react during a long computation', async () => {
  const clock = vi.spyOn(performance, 'now');
  let time = 0;
  clock.mockImplementation(() => (time += 20));
  let hasReacted = false;
  setTimeout(() => (hasReacted = true));
  await solveCaptcha(work);
  expect(hasReacted).toBe(true);
});

it('only computes a proof when the server asks for one', async () => {
  const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(Response.json(work)));
  vi.stubGlobal('fetch', fetchMock);
  const request = vi.fn<(options: { headers: Record<string, string> }) => Promise<string>>();
  request.mockResolvedValue('sent');
  expect(await withCaptcha(request)).toBe('sent');
  expect(fetchMock).not.toHaveBeenCalled();

  request.mockClear();
  request.mockRejectedValueOnce(new ApiError('CAPTCHA_REQUIRED'));
  expect(await withCaptcha(request)).toBe('sent');
  expect(request).toHaveBeenCalledTimes(2);
  expect(request.mock.lastCall?.[0].headers['x-captcha-response']).toMatch(
    /^challenge:\d+,\d+,\d+$/,
  );

  request.mockClear();
  request.mockRejectedValue(new ApiError('BANNED_USER'));
  await expect(withCaptcha(request)).rejects.toThrow('BANNED_USER');
  expect(request).toHaveBeenCalledTimes(1);
});

it('asks Turnstile when the server uses it', async () => {
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ turnstileSiteKey: 'site' })));
  vi.mocked(askTurnstile).mockResolvedValue('token');
  const request = vi.fn<(options: { headers: Record<string, string> }) => Promise<string>>();
  request.mockRejectedValueOnce(new ApiError('CAPTCHA_REQUIRED')).mockResolvedValue('sent');
  expect(await withCaptcha(request)).toBe('sent');
  expect(askTurnstile).toHaveBeenCalledWith('site');
  expect(request).toHaveBeenLastCalledWith({ headers: { 'x-captcha-response': 'token' } });
});
