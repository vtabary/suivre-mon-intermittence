import { z } from 'zod';

/** Length matters more than the kinds of characters. */
export const passwordMinLength = 12;
export const passwordMaxLength = 200;

/** Identifies an account. The case is ignored. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

/** Requests to change the address of an account, when each one sends a message. */
export const emailChangesPerHour = 5;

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

/**
 * Tells whether someone has to confirm their address before using an instance that sends e-mails.
 * An administrator does not: they would be locked out by the mail server that they have to repair.
 */
export const mustConfirmEmail = ({
  role,
  emailConfirmed,
}: Pick<Account, 'role' | 'emailConfirmed'>) => role !== 'admin' && !emailConfirmed;
