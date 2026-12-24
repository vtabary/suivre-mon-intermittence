import { z } from 'zod';

/** Response of `POST /api/admin/accounts/:id/password-reset`: the only one with the token. */
export const createdPasswordResetSchema = z.object({
  token: z.string(),
  expiresAt: z.iso.datetime(),
});
export type CreatedPasswordReset = z.infer<typeof createdPasswordResetSchema>;

/** Response of `POST /api/password-resets/check`, for a valid link. */
export const passwordResetCheckSchema = z.object({
  email: z.string(),
  expiresAt: z.iso.datetime(),
});
export type PasswordResetCheck = z.infer<typeof passwordResetCheckSchema>;
