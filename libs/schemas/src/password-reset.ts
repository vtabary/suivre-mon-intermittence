import { z } from 'zod';
import { newPasswordSchema } from './auth.ts';
import { tokenSchema } from './token.ts';

/** Response of `POST /api/admin/accounts/:id/password-reset`: the only one with the token. */
export const createdPasswordResetSchema = z.object({
  token: z.string(),
  expiresAt: z.iso.datetime(),
});
export type CreatedPasswordReset = z.infer<typeof createdPasswordResetSchema>;

/** Body of `POST /api/password-resets/check`. */
export const passwordResetCheckRequestSchema = z.object({ token: tokenSchema });

/** Response of `POST /api/password-resets/check`, for a valid link. */
export const passwordResetCheckSchema = z.object({
  email: z.string(),
  expiresAt: z.iso.datetime(),
});
export type PasswordResetCheck = z.infer<typeof passwordResetCheckSchema>;

/** Body of `POST /api/password-resets`. */
export const passwordResetRequestSchema = z.object({
  token: tokenSchema,
  password: newPasswordSchema,
});
export type PasswordResetRequest = z.infer<typeof passwordResetRequestSchema>;
