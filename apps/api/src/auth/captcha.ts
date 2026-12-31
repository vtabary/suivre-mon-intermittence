import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { captchaAttempt, captchaHeader, solvesCaptcha, type CaptchaDemand } from '@smi/schemas';
import type { FastifyRequest } from 'fastify';
import { HttpError } from '../http.ts';
import type { SettingsRepository } from '../repositories/settings.ts';
import { AttemptLimiter } from './attempt-limiter.ts';
import type { TurnstileConfig } from './turnstile.ts';

/** Long enough for a slow phone. */
export const challengeLifetime = 5 * 60 * 1000;
const puzzles = 16;
// With 16 puzzles, about 260,000 hashes: a second or so on most devices.
const defaultDifficulty = 14;

interface CaptchaOptions {
  turnstile?: TurnstileConfig | undefined;
  difficulty?: number | undefined;
}

/**
 * Protects the public forms from robots, when the administrator wants it. Browsers do some
 * computation, and nothing leaves the instance, unless Turnstile is configured.
 */
export class Captcha {
  readonly #settings: SettingsRepository;
  readonly #turnstile: TurnstileConfig | undefined;
  readonly #difficulty: number;
  // Only in memory, like the list of used challenges: after a restart, no old proof is accepted.
  readonly #key = randomBytes(32);
  readonly #used = new AttemptLimiter(1, challengeLifetime);

  constructor(
    settings: SettingsRepository,
    { turnstile, difficulty = defaultDifficulty }: CaptchaOptions = {},
  ) {
    this.#settings = settings;
    this.#turnstile = turnstile;
    this.#difficulty = difficulty;
  }

  /** Tells what to do. A challenge is not stored, so that strangers cannot fill the memory. */
  createDemand(): CaptchaDemand {
    if (this.#turnstile) return { turnstileSiteKey: this.#turnstile.siteKey };
    const content = `${String(Date.now() + challengeLifetime)}.${randomBytes(12).toString('base64url')}`;
    return {
      challenge: `${content}.${this.#sign(content)}`,
      puzzles,
      difficulty: this.#difficulty,
    };
  }

  /** Throws when the captcha is on and the request does not carry a new, valid proof. */
  async require({ headers }: FastifyRequest): Promise<void> {
    if (!(await this.#settings.read()).captcha) return;
    const proof = headers[captchaHeader];
    // The plugin of `turnstile.ts` then has Cloudflare check it.
    const isAccepted = (value: string) => (this.#turnstile ? value !== '' : this.#accept(value));
    if (typeof proof === 'string' && isAccepted(proof)) return;
    throw new HttpError(403, 'CAPTCHA_REQUIRED', 'A new proof is required');
  }

  #accept(proof: string): boolean {
    const [challenge = '', solutions = ''] = proof.split(':');
    const [expiresAt = '', random = '', signature = ''] = challenge.split('.');
    const expected = Buffer.from(this.#sign(`${expiresAt}.${random}`));
    const received = Buffer.from(signature);
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) return false;
    // Written again from its parts: with anything added, it would pass for another challenge.
    const signed = `${expiresAt}.${random}.${signature}`;
    if (challenge !== signed || Number(expiresAt) <= Date.now()) return false;

    const attempts = solutions.split(',');
    if (attempts.length !== puzzles) return false;
    const isSolved = attempts.every((attempt, puzzle) => {
      const text = captchaAttempt(challenge, puzzle, Number(attempt));
      return solvesCaptcha(createHash('sha256').update(text).digest(), this.#difficulty);
    });
    return isSolved && this.#used.record(challenge) === 0;
  }

  #sign(content: string): string {
    return createHmac('sha256', this.#key).update(content).digest('base64url');
  }
}
