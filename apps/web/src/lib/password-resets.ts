import { createdPasswordResetSchema, linkPaths, passwordResetCheckSchema } from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { sendAndRead } from '@/lib/api';
import { ask, authClient } from '@/lib/auth-client';
import { withCaptcha } from '@/lib/captcha';
import { signIn } from '@/lib/session';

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
export const requestPasswordReset = (email: string) =>
  withCaptcha((options) => ask(authClient.requestPasswordReset({ email }, options)));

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

interface PasswordReset {
  token: string;
  email: string;
  password: string;
}

/** Replaces the password, then signs in with it. */
export async function resetPassword({ token, email, password }: PasswordReset) {
  await ask(authClient.resetPassword({ token, newPassword: password }));
  return signIn({ email, password });
}
