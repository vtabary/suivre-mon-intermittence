import type { EmailStatus } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { requireAuthentication } from '../auth/guard.ts';
import type { Emails } from '../email/emails.ts';
import { emailUnavailable, HttpError } from '../http.ts';

/** Registers the routes with which the administrator checks the mail server. */
export function registerEmailRoutes(app: FastifyInstance, emails: Emails | undefined): void {
  app.get('/api/admin/email', (_request, reply) => {
    const status: EmailStatus = emails?.status ?? null;
    // Fastify would send an empty body instead of `null`.
    return reply.type('application/json').send(JSON.stringify(status));
  });

  /** Sends a message to the administrator who asks for it. */
  app.post('/api/admin/email/test', async (request, reply) => {
    if (!emails) throw emailUnavailable();
    if (!(await emails.sendTest(requireAuthentication(request).user.email))) {
      throw new HttpError(502, 'EMAIL_NOT_SENT', 'The mail server did not accept the message');
    }
    return reply.code(204).send();
  });
}
