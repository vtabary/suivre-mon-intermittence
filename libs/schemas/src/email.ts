import { z } from 'zod';
import { emailSchema, tokenSchema } from './auth.ts';

/**
 * Pages opened by the links, which the server writes in e-mails and the interface displays. The
 * token is placed after the `#`, which browsers never send: it stays out of server logs.
 */
export const linkPaths = {
  invitation: '/invitation',
  passwordReset: '/nouveau-mot-de-passe',
  emailConfirmation: '/confirmation',
} as const;

export const smtpSecurities = ['tls', 'starttls', 'none'] as const;

/**
 * Response of `GET /api/admin/email`: null when no server is configured. Never has the password.
 */
export const emailStatusSchema = z
  .object({
    host: z.string(),
    port: z.number(),
    security: z.enum(smtpSecurities),
    user: z.string().nullable(),
    from: z.string(),
    /** Start of the links in the messages. */
    publicUrl: z.string(),
  })
  .nullable();
export type EmailStatus = z.infer<typeof emailStatusSchema>;

/** Body of `POST /api/password-resets/request`, whose answer is the same for any address. */
export const passwordResetEmailRequestSchema = z.object({ email: emailSchema });
export type PasswordResetEmailRequest = z.infer<typeof passwordResetEmailRequestSchema>;

/** Body of `PUT /api/account/email-confirmation`. */
export const emailConfirmationRequestSchema = z.object({ token: tokenSchema });
export type EmailConfirmationRequest = z.infer<typeof emailConfirmationRequestSchema>;
