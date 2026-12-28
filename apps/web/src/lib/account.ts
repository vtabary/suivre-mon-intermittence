import { signInMethodsSchema } from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { emailTimeout, sendAndRead } from '@/lib/api';
import { ask, authClient } from '@/lib/auth-client';

export const openSessionsQuery = queryOptions({
  queryKey: ['account', 'sessions'],
  queryFn: async () => {
    const [sessions, own] = await Promise.all([
      ask(authClient.listSessions()),
      ask(authClient.getSession()),
    ]);
    return sessions
      .map((session) => ({ ...session, current: session.id === own.session.id }))
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  },
});

export const signInMethodsQuery = queryOptions({
  queryKey: ['account', 'sign-in-methods'],
  queryFn: ({ signal }) =>
    sendAndRead(signInMethodsSchema, '/api/account/sign-in-methods', { signal }),
});

export const revokeSession = (token: string) => ask(authClient.revokeSession({ token }));

export const revokeOtherSessions = () => ask(authClient.revokeOtherSessions());

export const changePassword = (body: { currentPassword: string; newPassword: string }) =>
  ask(authClient.changePassword({ ...body, revokeOtherSessions: true }));

/** Deletes the account and all its data. Without a password, the sign-in must be recent. */
export const deleteAccount = (password?: string) =>
  ask(authClient.deleteUser(password === undefined ? {} : { password }));

export const requestEmailConfirmation = (email: string) =>
  ask(authClient.sendVerificationEmail({ email, fetchOptions: { timeout: emailTimeout } }));

export const confirmEmail = (token: string) => ask(authClient.verifyEmail({ query: { token } }));
