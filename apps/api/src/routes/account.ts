import { passwordChangeRequestSchema, type OpenSessions } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { AttemptLimiter } from '../auth/attempt-limiter.ts';
import { requireAuthentication } from '../auth/guard.ts';
import { hashPassword, verifyPassword } from '../auth/password.ts';
import { tooManyAttempts } from '../auth/too-many-attempts.ts';
import { HttpError, parseBody } from '../http.ts';
import type { SessionRepository } from '../repositories/sessions.ts';
import type { UserRepository } from '../repositories/users.ts';

/** Registers the routes with which people manage their own account. */
export function registerAccountRoutes(
  app: FastifyInstance,
  users: UserRepository,
  sessions: SessionRepository,
): void {
  // An unattended device must not allow guessing the password.
  const passwordAttempts = new AttemptLimiter(5, 15 * 60 * 1000);

  app.put('/api/account/password', async (request, reply) => {
    const { user, session } = requireAuthentication(request);
    const { currentPassword, newPassword } = parseBody(passwordChangeRequestSchema, request.body);

    const wait = passwordAttempts.record(user.id);
    if (wait > 0) throw tooManyAttempts(reply, wait);
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new HttpError(403, 'wrong_password', 'The current password is wrong');
    }
    passwordAttempts.reset(user.id);

    users.changePassword(user.id, await hashPassword(newPassword), session.id);
    return reply.code(204).send();
  });

  app.get('/api/account/sessions', (request): OpenSessions => {
    const { user, session } = requireAuthentication(request);
    return sessions.list(user.id).map(({ id, userAgent, createdAt, lastSeenAt }) => ({
      id,
      current: id === session.id,
      userAgent,
      createdAt: createdAt.toISOString(),
      lastSeenAt: lastSeenAt.toISOString(),
    }));
  });

  /** Signs out every device except the one that asks for it. */
  app.delete('/api/account/sessions', (request, reply) => {
    const { user, session } = requireAuthentication(request);
    sessions.deleteOthers(user.id, session.id);
    return reply.code(204).send();
  });

  app.delete<{ Params: { id: string } }>('/api/account/sessions/:id', (request, reply) => {
    const { user } = requireAuthentication(request);
    if (!sessions.delete(user.id, request.params.id)) {
      throw new HttpError(404, 'not_found', 'Unknown session');
    }
    return reply.code(204).send();
  });
}
