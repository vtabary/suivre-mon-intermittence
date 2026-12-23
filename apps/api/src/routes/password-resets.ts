import {
  passwordResetCheckRequestSchema,
  passwordResetRequestSchema,
  type PasswordResetCheck,
  type SessionState,
} from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { openSession } from '../auth/open-session.ts';
import { hashPassword } from '../auth/password.ts';
import { HttpError, parseBody } from '../http.ts';
import type { PasswordResetRepository } from '../repositories/password-resets.ts';
import type { SessionRepository } from '../repositories/sessions.ts';

/** Registers the routes with which the holder of a link chooses a new password. */
export function registerPasswordResetRoutes(
  app: FastifyInstance,
  passwordResets: PasswordResetRepository,
  sessions: SessionRepository,
): void {
  const config = { public: true };
  const invalidLink = () =>
    new HttpError(404, 'invalid_password_reset', 'The link is unknown, used, replaced or expired');

  app.post('/api/password-resets/check', { config }, (request): PasswordResetCheck => {
    const { token } = parseBody(passwordResetCheckRequestSchema, request.body);
    const found = passwordResets.find(token);
    if (!found) throw invalidLink();
    return { email: found.email, expiresAt: found.expiresAt.toISOString() };
  });

  app.post('/api/password-resets', { config }, async (request, reply): Promise<SessionState> => {
    const { token, password } = parseBody(passwordResetRequestSchema, request.body);
    // Checked first, so that strangers cannot make the server compute slow hashes.
    if (!passwordResets.find(token)) throw invalidLink();
    const user = passwordResets.redeem(token, await hashPassword(password));
    if (!user) throw invalidLink();
    return openSession(request, reply, sessions, user);
  });
}
