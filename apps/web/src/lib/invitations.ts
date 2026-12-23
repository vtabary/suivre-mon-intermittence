import {
  createdInvitationSchema,
  invitationCheckSchema,
  invitationsSchema,
  type InvitationRequest,
} from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { send, sendAndRead } from '@/lib/api';

export const invitationPath = '/invitation';

/** The token is placed after the `#`, which browsers never send: it stays out of server logs. */
export const invitationLink = (token: string) =>
  `${window.location.origin}${invitationPath}#${token}`;

export const invitationsQuery = queryOptions({
  queryKey: ['admin', 'invitations'],
  queryFn: ({ signal }) => sendAndRead(invitationsSchema, '/api/admin/invitations', { signal }),
});

export const createInvitation = (body: InvitationRequest) =>
  sendAndRead(createdInvitationSchema, '/api/admin/invitations', { method: 'POST', body });

export const revokeInvitation = (id: string) =>
  send(`/api/admin/invitations/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const invitationCheckQuery = (token: string) =>
  queryOptions({
    queryKey: ['invitation', token],
    queryFn: ({ signal }) =>
      sendAndRead(invitationCheckSchema, '/api/invitations/check', {
        method: 'POST',
        body: { token },
        signal,
      }),
  });
