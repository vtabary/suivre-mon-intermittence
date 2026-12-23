import {
  createdPasswordResetSchema,
  passwordResetCheckSchema,
  sessionStateSchema,
  type PasswordResetRequest,
} from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { sendAndRead } from '@/lib/api';

export const passwordResetPath = '/nouveau-mot-de-passe';

/** The token is placed after the `#`, which browsers never send: it stays out of server logs. */
export const passwordResetLink = (token: string) =>
  `${window.location.origin}${passwordResetPath}#${token}`;

export const createPasswordReset = (accountId: string) =>
  sendAndRead(
    createdPasswordResetSchema,
    `/api/admin/accounts/${encodeURIComponent(accountId)}/password-reset`,
    { method: 'POST' },
  );

export const passwordResetCheckQuery = (token: string) =>
  queryOptions({
    queryKey: ['password-reset', token],
    queryFn: ({ signal }) =>
      sendAndRead(passwordResetCheckSchema, '/api/password-resets/check', {
        method: 'POST',
        body: { token },
        signal,
      }),
  });

export const resetPassword = (body: PasswordResetRequest) =>
  sendAndRead(sessionStateSchema, '/api/password-resets', { method: 'POST', body });
