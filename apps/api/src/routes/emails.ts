import {
  emailConfirmationRequestSchema,
  passwordResetEmailRequestSchema,
  type EmailStatus,
} from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { AttemptLimiter, networkOf, tooManyAttempts } from '../auth/attempt-limiter.ts';
import type { EmailConfirmations } from '../auth/email-confirmations.ts';
import { requireAuthentication } from '../auth/guard.ts';
import type { Emails } from '../email/emails.ts';
import { emailUnavailable, HttpError, parseBody } from '../http.ts';

const attemptDuration = 15 * 60 * 1000;

const notSent = () =>
  new HttpError(502, 'email_not_sent', 'The mail server did not accept the message');

/** Registers the routes that send e-mails, and the one that confirms an address. */
export function registerEmailRoutes(
  app: FastifyInstance,
  emails: Emails | undefined,
  confirmations: EmailConfirmations,
): void {
  app.get('/api/admin/email', (_request, reply) => {
    const status: EmailStatus = emails?.status ?? null;
    // Fastify would send an empty body instead of `null`.
    return reply.type('application/json').send(JSON.stringify(status));
  });

  /** Sends a message to the administrator who asks for it. */
  app.post('/api/admin/email/test', async (request, reply) => {
    if (!emails) throw emailUnavailable();
    if (!(await emails.sendTest(requireAuthentication(request).user.email))) throw notSent();
    return reply.code(204).send();
  });

  const resetRequests = new AttemptLimiter(10, attemptDuration);
  app.post('/api/password-resets/request', { config: { public: true } }, (request, reply) => {
    if (!emails) throw emailUnavailable();
    const { email } = parseBody(passwordResetEmailRequestSchema, request.body);
    const wait = resetRequests.record(networkOf(request.ip));
    if (wait > 0) throw tooManyAttempts(reply, wait);
    emails.requestPasswordReset(email);
    return reply.code(204).send();
  });

  const confirmationRequests = new AttemptLimiter(3, attemptDuration);
  app.post('/api/account/email-confirmation', async (request, reply) => {
    const { user } = requireAuthentication(request);
    if (!emails) throw emailUnavailable();
    if (!user.emailVerified) {
      const wait = confirmationRequests.record(user.id);
      if (wait > 0) throw tooManyAttempts(reply, wait);
      if (!(await emails.sendConfirmation(user))) throw notSent();
    }
    return reply.code(204).send();
  });

  app.put('/api/account/email-confirmation', async (request, reply) => {
    const { user } = requireAuthentication(request);
    const { token } = parseBody(emailConfirmationRequestSchema, request.body);
    if (!(await confirmations.confirm(user, token))) {
      throw new HttpError(
        404,
        'invalid_email_confirmation',
        'The link is unknown, used, expired or for another account',
      );
    }
    return reply.code(204).send();
  });
}
