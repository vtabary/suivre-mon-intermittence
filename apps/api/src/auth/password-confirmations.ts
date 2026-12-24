import type { FastifyReply } from 'fastify';
import { AttemptLimiter, tooManyAttempts } from './attempt-limiter.ts';

/**
 * Counts the attempts at typing the password again before a sensitive change: an unattended device
 * must not allow guessing it. The count is common to all these changes.
 */
export class PasswordConfirmations {
  readonly #attempts = new AttemptLimiter(5, 15 * 60 * 1000);

  /** Runs a call that throws when the password is wrong. */
  async run<Result>(
    reply: FastifyReply,
    userId: string,
    call: () => Promise<Result>,
  ): Promise<Result> {
    const wait = this.#attempts.record(userId);
    if (wait > 0) throw tooManyAttempts(reply, wait);
    const result = await call();
    this.#attempts.reset(userId);
    return result;
  }
}
