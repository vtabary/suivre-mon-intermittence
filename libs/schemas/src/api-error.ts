import { z } from 'zod';

export const errorCodes = [
  'invalid_request',
  'unauthenticated',
  'cross_origin',
  'setup_already_done',
  'invalid_credentials',
  'wrong_password',
  'too_many_attempts',
  'not_found',
] as const;

export type ErrorCode = (typeof errorCodes)[number];

/** Body of the errors that the interface can explain. */
export const apiErrorSchema = z.object({ code: z.enum(errorCodes) });
