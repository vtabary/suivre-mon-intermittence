import { z } from 'zod';

/** Header that carries the proof of a public form. Better Auth reads the same one. */
export const captchaHeader = 'x-captcha-response';

/** Work to do before sending a public form. */
export const captchaChallengeSchema = z.object({
  challenge: z.string().max(200),
  /** Several small puzzles take a steadier time than a single large one. */
  puzzles: z.number().int().min(1).max(64),
  /** Number of zero bits at the start of the hash that solves a puzzle. */
  difficulty: z.number().int().min(0).max(32),
});
export type CaptchaChallenge = z.infer<typeof captchaChallengeSchema>;

/** Response of `GET /api/captcha`: what the server wants before it accepts a public form. */
export const captchaDemandSchema = z.union([
  captchaChallengeSchema,
  z.object({ turnstileSiteKey: z.string() }),
]);
export type CaptchaDemand = z.infer<typeof captchaDemandSchema>;

/** Text to hash with SHA-256 when trying a number on a puzzle. */
export const captchaAttempt = (challenge: string, puzzle: number, attempt: number) =>
  `${challenge}.${String(puzzle)}.${String(attempt)}`;

/** Tells whether a hash starts with enough zero bits. */
export function solvesCaptcha(hash: Uint8Array, difficulty: number): boolean {
  const [a = 0, b = 0, c = 0, d = 0] = hash;
  return Math.clz32((a << 24) | (b << 16) | (c << 8) | d) >= difficulty;
}

/** Value of the header: the challenge, then the number found for each puzzle. */
export const captchaProof = (challenge: string, solutions: number[]) =>
  `${challenge}:${solutions.join(',')}`;
