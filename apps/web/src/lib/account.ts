import {
  openSessionsSchema,
  signInMethodsSchema,
  type EmailConfirmationRequest,
  type PasswordChangeRequest,
} from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { emailTimeout, send, sendAndRead } from '@/lib/api';

export const openSessionsQuery = queryOptions({
  queryKey: ['account', 'sessions'],
  queryFn: ({ signal }) => sendAndRead(openSessionsSchema, '/api/account/sessions', { signal }),
});

export const signInMethodsQuery = queryOptions({
  queryKey: ['account', 'sign-in-methods'],
  queryFn: ({ signal }) =>
    sendAndRead(signInMethodsSchema, '/api/account/sign-in-methods', { signal }),
});

export const revokeSession = (id: string) =>
  send(`/api/account/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const revokeOtherSessions = () => send('/api/account/sessions', { method: 'DELETE' });

export const changePassword = (body: PasswordChangeRequest) =>
  send('/api/account/password', { method: 'PUT', body });

export const requestEmailConfirmation = () =>
  send('/api/account/email-confirmation', { method: 'POST', timeout: emailTimeout });

export const confirmEmail = (body: EmailConfirmationRequest) =>
  send('/api/account/email-confirmation', { method: 'PUT', body });
