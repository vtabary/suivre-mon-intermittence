import { z } from 'zod';

export const passwordMinLength = 12;
export const passwordMaxLength = 200;

/** Identifies an account. The case is ignored. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

/** Rules of a new password. Length matters more than the kinds of characters. */
export const newPasswordSchema = z.string().min(passwordMinLength).max(passwordMaxLength);

// An existing password is only compared, so its rules are not checked again.
export const existingPasswordSchema = z.string().min(1).max(passwordMaxLength);

/** Secret of a link. Any text is accepted: an incomplete link is invalid, not a malformed request. */
export const tokenSchema = z.string().max(200);

/** Body of `POST /api/setup`. */
export const setupRequestSchema = z.object({ email: emailSchema, password: newPasswordSchema });
export type SetupRequest = z.infer<typeof setupRequestSchema>;

/** Body of `POST /api/session`. */
export const signInRequestSchema = z.object({
  email: emailSchema,
  password: existingPasswordSchema,
});
export type SignInRequest = z.infer<typeof signInRequestSchema>;

/** Body of `PUT /api/account/password`. */
export const passwordChangeRequestSchema = z.object({
  currentPassword: existingPasswordSchema,
  newPassword: newPasswordSchema,
});
export type PasswordChangeRequest = z.infer<typeof passwordChangeRequestSchema>;

export const accountSchema = z.object({
  id: z.string(),
  email: z.string(),
  role: z.enum(['admin', 'member']),
  /** Only a confirmed address receives the links that reset the password. */
  emailConfirmed: z.boolean(),
});
export type Account = z.infer<typeof accountSchema>;

/** Response of `GET /api/session`, and of the routes that open a session. */
export const sessionStateSchema = z.discriminatedUnion('status', [
  /** No account exists yet: the first one becomes the administrator. */
  z.object({ status: z.literal('setup-required') }),
  z.object({ status: z.literal('signed-out') }),
  /** The password was right, but the account also requires a code. */
  z.object({ status: z.literal('two-factor-required') }),
  z.object({ status: z.literal('signed-in'), account: accountSchema }),
]);
export type SessionState = z.infer<typeof sessionStateSchema>;

/** Response of `GET /api/account/sessions`, most recently used first. */
export const openSessionsSchema = z.array(
  z.object({
    id: z.string(),
    current: z.boolean(),
    userAgent: z.string().nullable(),
    createdAt: z.iso.datetime(),
    lastSeenAt: z.iso.datetime(),
  }),
);
export type OpenSessions = z.infer<typeof openSessionsSchema>;
