import {
  passwordResetCheckRequestSchema,
  passwordResetRequestSchema,
  type PasswordResetCheck,
  type SessionState,
} from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import type { Auth } from '../auth/auth.ts';
import { callLibrary } from '../auth/library.ts';
import type { PasswordResets } from '../auth/password-resets.ts';
import { signIn } from '../auth/sign-in.ts';
import { HttpError, parseBody } from '../http.ts';

/** Registers the routes with which the holder of a link chooses a new password. */
export function registerPasswordResetRoutes(
  app: FastifyInstance,
  auth: Auth,
  passwordResets: PasswordResets,
): void {
  const config = { public: true };

  async function findLink(token: string) {
    const found = await passwordResets.find(token);
    if (found) return found;
    throw new HttpError(
      404,
      'invalid_password_reset',
      'The link is unknown, used, replaced or expired',
    );
  }

  app.post(
    '/api/password-resets/check',
    { config },
    async (request): Promise<PasswordResetCheck> => {
      const { token } = parseBody(passwordResetCheckRequestSchema, request.body);
      const { email, expiresAt } = await findLink(token);
      return { email, expiresAt: expiresAt.toISOString() };
    },
  );

  app.post('/api/password-resets', { config }, async (request, reply): Promise<SessionState> => {
    const { token, password } = parseBody(passwordResetRequestSchema, request.body);
    const { email } = await findLink(token);
    await callLibrary(request, reply, (options) =>
      auth.api.resetPassword({ body: { token, newPassword: password }, ...options }),
    );
    return signIn(auth, request, reply, { email, password });
  });
}
