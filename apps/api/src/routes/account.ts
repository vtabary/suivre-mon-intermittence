import { passwordChangeRequestSchema, type OpenSessions } from '@smi/schemas';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AttemptLimiter, tooManyAttempts } from '../auth/attempt-limiter.ts';
import type { Auth } from '../auth/auth.ts';
import { requireAuthentication } from '../auth/guard.ts';
import { callLibrary } from '../auth/library.ts';
import type { Emails } from '../email/emails.ts';
import { HttpError, parseBody } from '../http.ts';
import type { UserRepository } from '../repositories/users.ts';

/** Registers the routes with which people manage their own account. */
export function registerAccountRoutes(
  app: FastifyInstance,
  auth: Auth,
  users: UserRepository,
  emails: Emails | undefined,
): void {
  // An unattended device must not allow guessing the password.
  const passwordAttempts = new AttemptLimiter(5, 15 * 60 * 1000);

  app.put('/api/account/password', async (request, reply) => {
    const { user } = requireAuthentication(request);
    const { currentPassword, newPassword } = parseBody(passwordChangeRequestSchema, request.body);

    const wait = passwordAttempts.record(user.id);
    if (wait > 0) throw tooManyAttempts(reply, wait);
    await callLibrary(request, reply, (options) =>
      auth.api.changePassword({
        body: { currentPassword, newPassword, revokeOtherSessions: true },
        ...options,
      }),
    );
    passwordAttempts.reset(user.id);
    users.cancelLinks(user.id);
    emails?.alertPasswordChange(user);
    return reply.code(204).send();
  });

  const listSessions = (request: FastifyRequest, reply: FastifyReply) =>
    callLibrary(request, reply, (options) => auth.api.listSessions(options));

  app.get('/api/account/sessions', async (request, reply): Promise<OpenSessions> => {
    const { session } = requireAuthentication(request);
    const sessions = await listSessions(request, reply);
    return sessions
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map(({ id, userAgent, createdAt, updatedAt }) => ({
        id,
        current: id === session.id,
        userAgent: userAgent || null,
        createdAt: createdAt.toISOString(),
        lastSeenAt: updatedAt.toISOString(),
      }));
  });

  /** Signs out every device except the one that asks for it. */
  app.delete('/api/account/sessions', async (request, reply) => {
    await callLibrary(request, reply, (options) => auth.api.revokeOtherSessions(options));
    return reply.code(204).send();
  });

  app.delete<{ Params: { id: string } }>('/api/account/sessions/:id', async (request, reply) => {
    // The library designates a session by its token, which the interface never receives.
    const sessions = await listSessions(request, reply);
    const found = sessions.find(({ id }) => id === request.params.id);
    if (!found) throw new HttpError(404, 'not_found', 'Unknown session');
    await callLibrary(request, reply, (options) =>
      auth.api.revokeSession({ body: { token: found.token }, ...options }),
    );
    return reply.code(204).send();
  });
}
