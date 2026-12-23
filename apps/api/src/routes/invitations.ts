import {
  invitationRequestSchema,
  type CreatedInvitation,
  type Invitation as InvitationView,
} from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import type { Emails } from '../email/emails.ts';
import { emailUnavailable, HttpError, parseBody } from '../http.ts';
import type { Invitation, InvitationRepository } from '../repositories/invitations.ts';

const toView = ({ id, label, email, createdAt, expiresAt }: Invitation): InvitationView => ({
  id,
  label,
  email,
  createdAt: createdAt.toISOString(),
  expiresAt: expiresAt.toISOString(),
});

/** Registers the routes with which the administrator manages invitations. */
export function registerInvitationRoutes(
  app: FastifyInstance,
  invitations: InvitationRepository,
  emails: Emails | undefined,
): void {
  app.get('/api/admin/invitations', (): InvitationView[] => invitations.list().map(toView));

  app.post('/api/admin/invitations', async (request, reply): Promise<CreatedInvitation> => {
    const { label, email } = parseBody(invitationRequestSchema, request.body);
    if (email !== undefined && !emails) throw emailUnavailable();
    const { invitation, token } = invitations.create(label);
    // The link can also be handed over: a failure does not cancel it, and is seen from the result.
    if (email !== undefined && (await emails?.sendInvitation(email, token, invitation.expiresAt))) {
      invitations.recordDelivery(invitation.id, email);
      invitation.email = email;
    }
    reply.code(201);
    return { invitation: toView(invitation), token };
  });

  app.delete<{ Params: { id: string } }>('/api/admin/invitations/:id', (request, reply) => {
    if (!invitations.delete(request.params.id)) {
      throw new HttpError(404, 'not_found', 'Unknown invitation');
    }
    return reply.code(204).send();
  });
}
