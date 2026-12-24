import { linkCheckRequestSchema, type PasswordResetCheck } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import type { PasswordResets } from '../auth/password-resets.ts';
import { HttpError, parseBody } from '../http.ts';

/** Registers the route that tells which account a link is for. */
export function registerPasswordResetRoutes(app: FastifyInstance, resets: PasswordResets): void {
  app.post(
    '/api/password-resets/check',
    { config: { public: true } },
    async (request): Promise<PasswordResetCheck> => {
      const { token } = parseBody(linkCheckRequestSchema, request.body);
      const found = await resets.find(token);
      if (!found) {
        throw new HttpError(404, 'INVALID_TOKEN', 'The link is unknown, used, replaced or expired');
      }
      return { email: found.user.email, expiresAt: found.expiresAt.toISOString() };
    },
  );
}
