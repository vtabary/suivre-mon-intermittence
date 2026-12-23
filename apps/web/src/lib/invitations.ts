import {
  createdInvitationSchema,
  invitationCheckSchema,
  invitationsSchema,
  linkPaths,
  type InvitationRequest,
} from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { emailTimeout, send, sendAndRead } from '@/lib/api';

export const invitationLink = (token: string) =>
  `${window.location.origin}${linkPaths.invitation}#${token}`;

export const invitationsQuery = queryOptions({
  queryKey: ['admin', 'invitations'],
  queryFn: ({ signal }) => sendAndRead(invitationsSchema, '/api/admin/invitations', { signal }),
});

export const createInvitation = (body: InvitationRequest) =>
  sendAndRead(createdInvitationSchema, '/api/admin/invitations', {
    method: 'POST',
    body,
    ...(body.email !== undefined && { timeout: emailTimeout }),
  });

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
