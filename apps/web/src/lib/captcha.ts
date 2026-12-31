import { sha256 } from '@noble/hashes/sha2.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';
import {
  captchaAttempt,
  captchaDemandSchema,
  captchaHeader,
  captchaProof,
  solvesCaptcha,
  type CaptchaChallenge,
} from '@smi/schemas';
import { ApiError, sendAndRead } from '@/lib/api';
import { askTurnstile } from '@/lib/turnstile';

/** Time spent computing before the page can react again, in milliseconds. */
const slice = 16;

/** Finds the numbers that solve a challenge, without freezing the page. */
export async function solveCaptcha(work: CaptchaChallenge): Promise<string> {
  const { challenge, puzzles, difficulty } = work;
  const solutions: number[] = [];
  let pauseAt = performance.now() + slice;
  for (let puzzle = 0; puzzle < puzzles; puzzle += 1) {
    let attempt = 0;
    // The browser has its own SHA-256, but not over HTTP, which local networks use.
    while (
      !solvesCaptcha(sha256(utf8ToBytes(captchaAttempt(challenge, puzzle, attempt))), difficulty)
    ) {
      attempt += 1;
      if (attempt % 256 === 0 && performance.now() > pauseAt) {
        await new Promise((resolve) => setTimeout(resolve));
        pauseAt = performance.now() + slice;
      }
    }
    solutions.push(attempt);
  }
  return captchaProof(challenge, solutions);
}

/**
 * Sends a public form, and starts again with a proof if the server asks for one. Its answer
 * decides, because the administrator can change the setting while the form is open.
 */
export async function withCaptcha<Result>(
  request: (options: { headers: Record<string, string> }) => Promise<Result>,
): Promise<Result> {
  try {
    return await request({ headers: {} });
  } catch (error) {
    if (!(error instanceof ApiError) || error.code !== 'CAPTCHA_REQUIRED') throw error;
  }
  const demand = await sendAndRead(captchaDemandSchema, '/api/captcha');
  const proof =
    'turnstileSiteKey' in demand
      ? await askTurnstile(demand.turnstileSiteKey)
      : await solveCaptcha(demand);
  return request({ headers: { [captchaHeader]: proof } });
}
