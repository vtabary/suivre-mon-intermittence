import type { ErrorCode } from '@smi/schemas';
import { APIError } from 'better-auth/api';

/** Refusal of a rule of the application, among the routes of Better Auth. */
export const refuse = (
  status: ConstructorParameters<typeof APIError>[0],
  code:
    | ErrorCode
    // Names of the library, for the same refusals.
    | 'INVALID_CODE'
    | 'INVALID_EMAIL'
    | 'INVALID_PASSWORD'
    | 'SESSION_NOT_FRESH'
    | 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
  message: string,
) => new APIError(status, { code, message });
