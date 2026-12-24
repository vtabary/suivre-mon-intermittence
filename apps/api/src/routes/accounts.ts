import {
  accountUpdateRequestSchema,
  type CreatedPasswordReset,
  type ManagedAccounts,
} from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import type { Auth } from '../auth/auth.ts';
import { callLibrary } from '../auth/library.ts';
import { passwordResetLifetime, type PasswordResets } from '../auth/password-resets.ts';
import { toAccount } from '../auth/sign-in.ts';
import { HttpError, parseBody } from '../http.ts';
import type { SecondFactorRepository } from '../repositories/second-factors.ts';
import type { StoredUser, UserRepository } from '../repositories/users.ts';

/** Registers the routes with which the administrator manages the other accounts. */
export function registerAccountsRoutes(
  app: FastifyInstance,
  auth: Auth,
  users: UserRepository,
  secondFactors: SecondFactorRepository,
  passwordResets: PasswordResets,
): void {
  /**
   * The administrator cannot lock themselves out, nor change their own password without typing
   * the current one.
   */
  function findManageable(id: string): StoredUser {
    const user = users.findById(id);
    if (!user) throw new HttpError(404, 'not_found', 'Unknown account');
    if (user.role === 'admin') {
      throw new HttpError(409, 'administrator_account', 'Not possible for an administrator');
    }
    return user;
  }

  app.get('/api/admin/accounts', (): ManagedAccounts => {
    const passkeyOwners = secondFactors.passkeyOwners();
    return users.list().map((user) => ({
      ...toAccount(user),
      disabled: user.banned,
      hasSecondFactor: user.twoFactorEnabled || passkeyOwners.has(user.id),
      createdAt: user.createdAt.toISOString(),
    }));
  });

  app.put<{ Params: { id: string } }>('/api/admin/accounts/:id', async (request, reply) => {
    const { disabled } = parseBody(accountUpdateRequestSchema, request.body);
    const { id: userId } = findManageable(request.params.id);
    if (disabled) {
      // Also signs out the devices of the account.
      await callLibrary(request, reply, (options) =>
        auth.api.banUser({ body: { userId }, ...options }),
      );
      users.cancelLinks(userId);
    } else {
      await callLibrary(request, reply, (options) =>
        auth.api.unbanUser({ body: { userId }, ...options }),
      );
    }
    return reply.code(204).send();
  });

  /** Lets someone who lost their device sign in with their password alone. */
  app.delete<{ Params: { id: string } }>(
    '/api/admin/accounts/:id/second-factors',
    (request, reply) => {
      secondFactors.reset(findManageable(request.params.id).id);
      return reply.code(204).send();
    },
  );

  app.post<{ Params: { id: string } }>(
    '/api/admin/accounts/:id/password-reset',
    async (request, reply): Promise<CreatedPasswordReset> => {
      const user = findManageable(request.params.id);
      if (user.banned) throw new HttpError(409, 'account_disabled', 'The account is disabled');
      users.cancelLinks(user.id);
      const { token, expiresAt } = await passwordResets.create(user.id, passwordResetLifetime);
      reply.code(201);
      return { token, expiresAt: expiresAt.toISOString() };
    },
  );
}
