import {
  invitationRequestSchema,
  type CreatedInvitation,
  type Invitation as InvitationView,
} from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { HttpError, parseBody } from '../http.ts';
import type { Invitation, InvitationRepository } from '../repositories/invitations.ts';

const toView = ({ id, label, createdAt, expiresAt }: Invitation): InvitationView => ({
  id,
  label,
  createdAt: createdAt.toISOString(),
  expiresAt: expiresAt.toISOString(),
});

/** Registers the routes with which the administrator manages invitations. */
export function registerInvitationRoutes(
  app: FastifyInstance,
  invitations: InvitationRepository,
): void {
  app.get('/api/admin/invitations', (): InvitationView[] => invitations.list().map(toView));

  app.post('/api/admin/invitations', (request, reply): CreatedInvitation => {
    const { label } = parseBody(invitationRequestSchema, request.body);
    const { invitation, token } = invitations.create(label);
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
