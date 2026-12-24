import { z } from 'zod';

/** Length matters more than the kinds of characters. */
export const passwordMinLength = 12;
export const passwordMaxLength = 200;

/** Identifies an account. The case is ignored. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

/** Body of the routes that tell what a link is for. The token stays out of URLs and logs. */
export const linkCheckRequestSchema = z.object({ token: z.string().max(200) });

export const accountSchema = z.object({
  id: z.string(),
  email: z.string(),
  role: z.enum(['admin', 'member']),
  /** Only a confirmed address receives the links that reset the password. */
  emailConfirmed: z.boolean(),
});
export type Account = z.infer<typeof accountSchema>;

/** Response of `GET /api/auth/session-state`. */
export const sessionStateSchema = z.discriminatedUnion('status', [
  /** No account exists yet: the first one becomes the administrator. */
  z.object({ status: z.literal('setup-required') }),
  z.object({ status: z.literal('signed-out') }),
  /** The password was right, but the account also requires a code. */
  z.object({ status: z.literal('two-factor-required') }),
  z.object({ status: z.literal('signed-in'), account: accountSchema }),
]);
export type SessionState = z.infer<typeof sessionStateSchema>;
