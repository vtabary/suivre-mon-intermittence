import {
  emailStatusSchema,
  instanceSettingsSchema,
  managedAccountsSchema,
  oidcStatusSchema,
  type InstanceSettings,
} from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { emailTimeout, send, sendAndRead } from '@/lib/api';
import { ask, authClient } from '@/lib/auth-client';

export const instanceSettingsQuery = queryOptions({
  queryKey: ['admin', 'settings'],
  queryFn: ({ signal }) => sendAndRead(instanceSettingsSchema, '/api/admin/settings', { signal }),
});

export const updateInstanceSettings = (body: InstanceSettings) =>
  sendAndRead(instanceSettingsSchema, '/api/admin/settings', { method: 'PUT', body });

export const oidcStatusQuery = queryOptions({
  queryKey: ['admin', 'oidc'],
  queryFn: ({ signal }) => sendAndRead(oidcStatusSchema, '/api/admin/oidc', { signal }),
});

export const emailStatusQuery = queryOptions({
  queryKey: ['admin', 'email'],
  queryFn: ({ signal }) => sendAndRead(emailStatusSchema, '/api/admin/email', { signal }),
});

export const sendTestEmail = () =>
  send('/api/admin/email/test', { method: 'POST', timeout: emailTimeout });

export const managedAccountsQuery = queryOptions({
  queryKey: ['admin', 'accounts'],
  queryFn: ({ signal }) => sendAndRead(managedAccountsSchema, '/api/admin/accounts', { signal }),
});

export const resetSecondFactors = (id: string) =>
  send(`/api/admin/accounts/${encodeURIComponent(id)}/second-factors`, { method: 'DELETE' });

export const setDisabled = ({ id: userId, disabled }: { id: string; disabled: boolean }) =>
  disabled
    ? ask(authClient.admin.banUser({ userId }))
    : ask(authClient.admin.unbanUser({ userId }));
