import type { CreatedPasswordReset, ManagedAccounts } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import type { PasswordResets } from '../auth/password-resets.ts';
import { HttpError } from '../http.ts';
import type { SecondFactorRepository } from '../repositories/second-factors.ts';
import type { StoredUser, UserRepository } from '../repositories/users.ts';

/** Registers the routes with which the administrator manages the other accounts. */
export function registerAccountsRoutes(
  app: FastifyInstance,
  users: UserRepository,
  secondFactors: SecondFactorRepository,
  passwordResets: PasswordResets,
): void {
  /** The administrator cannot get around their own password, nor their own second factor. */
  async function findManageable(id: string): Promise<StoredUser> {
    const user = await users.findById(id);
    if (!user) throw new HttpError(404, 'NOT_FOUND', 'Unknown account');
    if (user.role === 'admin') {
      throw new HttpError(409, 'ADMINISTRATOR_ACCOUNT', 'Not possible for an administrator');
    }
    return user;
  }

  app.get('/api/admin/accounts', async (): Promise<ManagedAccounts> => {
    const passkeyOwners = await secondFactors.passkeyOwners();
    return (await users.list()).map((user) => ({
      id: user.id,
      email: user.email,
      role: user.role,
      emailConfirmed: user.emailVerified,
      disabled: user.banned,
      hasSecondFactor: user.twoFactorEnabled || passkeyOwners.has(user.id),
      createdAt: user.createdAt.toISOString(),
    }));
  });

  /** Lets someone who lost their device sign in with their password alone. */
  app.delete<{ Params: { id: string } }>(
    '/api/admin/accounts/:id/second-factors',
    async (request, reply) => {
      const { id } = await findManageable(request.params.id);
      await secondFactors.reset(id);
      return reply.code(204).send();
    },
  );

  app.post<{ Params: { id: string } }>(
    '/api/admin/accounts/:id/password-reset',
    async (request, reply): Promise<CreatedPasswordReset> => {
      const user = await findManageable(request.params.id);
      if (user.banned) throw new HttpError(409, 'BANNED_USER', 'The account is disabled');
      const { token, expiresAt } = await passwordResets.create(user.id);
      reply.code(201);
      return { token, expiresAt: expiresAt.toISOString() };
    },
  );
}
