import {
  invitationRequestSchema,
  linkCheckRequestSchema,
  type CreatedInvitation,
  type InvitationCheck,
  type Invitation as InvitationView,
} from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import type { Emails } from '../email/emails.ts';
import { emailUnavailable, HttpError, invalidInvitation, parseBody } from '../http.ts';
import type { Invitation, InvitationRepository } from '../repositories/invitations.ts';

const toView = ({ id, label, email, createdAt, expiresAt }: Invitation): InvitationView => ({
  id,
  label,
  email,
  createdAt: createdAt.toISOString(),
  expiresAt: expiresAt.toISOString(),
});

/** Registers the management of invitations, and the route that checks a link. */
export function registerInvitationRoutes(
  app: FastifyInstance,
  invitations: InvitationRepository,
  emails: Emails | undefined,
): void {
  app.post(
    '/api/invitations/check',
    { config: { public: true } },
    async (request): Promise<InvitationCheck> => {
      const { token } = parseBody(linkCheckRequestSchema, request.body);
      const invitation = await invitations.find(token);
      if (!invitation) throw invalidInvitation();
      return { email: invitation.email, expiresAt: invitation.expiresAt.toISOString() };
    },
  );

  app.get('/api/admin/invitations', async (): Promise<InvitationView[]> =>
    (await invitations.list()).map(toView),
  );

  app.post('/api/admin/invitations', async (request, reply): Promise<CreatedInvitation> => {
    const { label, email } = parseBody(invitationRequestSchema, request.body);
    if (email !== undefined && !emails) throw emailUnavailable();
    const { invitation, token } = await invitations.create(label);
    // The link can also be handed over: a failure does not cancel it, and is seen from the result.
    if (email !== undefined && (await emails?.sendInvitation(email, token, invitation.expiresAt))) {
      await invitations.recordDelivery(invitation.id, email);
      invitation.email = email;
    }
    reply.code(201);
    return { invitation: toView(invitation), token };
  });

  app.delete<{ Params: { id: string } }>('/api/admin/invitations/:id', async (request, reply) => {
    if (!(await invitations.delete(request.params.id))) {
      throw new HttpError(404, 'NOT_FOUND', 'Unknown invitation');
    }
    return reply.code(204).send();
  });
}
