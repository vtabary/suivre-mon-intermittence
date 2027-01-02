import { z } from 'zod';

/** Refusals of the application, next to those of Better Auth, whose codes look the same. */
export type ErrorCode =
  | 'INVALID_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'CROSS_ORIGIN'
  | 'CAPTCHA_REQUIRED'
  | 'NOT_FOUND'
  | 'BANNED_USER'
  | 'ADMINISTRATOR_ACCOUNT'
  | 'REGISTRATION_CLOSED'
  | 'INVALID_INVITATION'
  | 'INVALID_TOKEN'
  | 'EMAIL_UNAVAILABLE'
  | 'EMAIL_NOT_SENT'
  | 'EMAIL_NOT_CONFIRMED'
  | 'EMAIL_UNCHANGED'
  | 'TOO_MANY_EMAIL_CHANGES'
  | 'SIRET_ALREADY_USED'
  | 'EMPLOYER_IN_USE'
  | 'ENTITLEMENT_ALREADY_EXISTS';

/** Body of the errors that the interface can explain. */
export const apiErrorSchema = z.object({ code: z.string() });
