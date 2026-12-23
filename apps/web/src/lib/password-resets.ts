import {
  createdPasswordResetSchema,
  linkPaths,
  passwordResetCheckSchema,
  sessionStateSchema,
  type PasswordResetEmailRequest,
  type PasswordResetRequest,
} from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { send, sendAndRead } from '@/lib/api';

export const forgottenPasswordPath = '/mot-de-passe-oublie';

export const passwordResetLink = (token: string) =>
  `${window.location.origin}${linkPaths.passwordReset}#${token}`;

export const createPasswordReset = (accountId: string) =>
  sendAndRead(
    createdPasswordResetSchema,
    `/api/admin/accounts/${encodeURIComponent(accountId)}/password-reset`,
    { method: 'POST' },
  );

/** The server answers the same whether the address has an account or not. */
export const requestPasswordReset = (body: PasswordResetEmailRequest) =>
  send('/api/password-resets/request', { method: 'POST', body });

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
