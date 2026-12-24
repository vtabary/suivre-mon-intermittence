import { z } from 'zod';

export const errorCodes = [
  'invalid_request',
  'unauthenticated',
  'forbidden',
  'cross_origin',
  'setup_already_done',
  'invalid_credentials',
  'wrong_password',
  'account_disabled',
  'administrator_account',
  'invalid_invitation',
  'invalid_password_reset',
  'registration_closed',
  'email_taken',
  'too_many_attempts',
  'email_unavailable',
  'email_not_sent',
  'invalid_email_confirmation',
  'password_required',
  'oidc_unavailable',
  'oidc_cancelled',
  'oidc_expired',
  'oidc_email_missing',
  'oidc_account_not_linked',
  'oidc_already_linked',
  'oidc_failed',
  'invalid_code',
  'two_factor_expired',
  'two_factor_already_enabled',
  'two_factor_disabled',
  'passkey_unknown',
  'passkey_failed',
  'not_found',
] as const;

export type ErrorCode = (typeof errorCodes)[number];

/** Body of the errors that the interface can explain. */
export const apiErrorSchema = z.object({ code: z.enum(errorCodes) });
