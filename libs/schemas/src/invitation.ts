import { z } from 'zod';
import { emailSchema, newPasswordSchema, tokenSchema } from './auth.ts';

export const invitationLabelMaxLength = 100;

/** Body of `POST /api/admin/invitations`. */
export const invitationRequestSchema = z.object({
  label: z.string().trim().max(invitationLabelMaxLength),
  /** Also sends the link to this address. */
  email: emailSchema.optional(),
});
export type InvitationRequest = z.infer<typeof invitationRequestSchema>;

export const invitationSchema = z.object({
  id: z.string(),
  label: z.string(),
  /** Address that received the link, if any. */
  email: z.string().nullable(),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
});
export type Invitation = z.infer<typeof invitationSchema>;

/** Response of `GET /api/admin/invitations`, most recent first. */
export const invitationsSchema = z.array(invitationSchema);

/** Response of `POST /api/admin/invitations`: the only one that contains the token. */
export const createdInvitationSchema = z.object({
  invitation: invitationSchema,
  token: z.string(),
});
export type CreatedInvitation = z.infer<typeof createdInvitationSchema>;

/** Body of `POST /api/invitations/check`. The token stays out of URLs, which end up in logs. */
export const invitationCheckRequestSchema = z.object({ token: tokenSchema });

/** Response of `POST /api/invitations/check`, for a valid invitation. */
export const invitationCheckSchema = z.object({
  /** Address that received the link, if any. */
  email: z.string().nullable(),
  expiresAt: z.iso.datetime(),
});
export type InvitationCheck = z.infer<typeof invitationCheckSchema>;

/** Body of `POST /api/accounts`. */
export const signUpRequestSchema = z.object({
  /** Token of an invitation. Without it, open registration is required. */
  token: tokenSchema.optional(),
  email: emailSchema,
  password: newPasswordSchema,
});
export type SignUpRequest = z.infer<typeof signUpRequestSchema>;
