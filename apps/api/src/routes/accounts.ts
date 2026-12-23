import {
  accountUpdateRequestSchema,
  type CreatedPasswordReset,
  type ManagedAccounts,
} from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { toAccount } from '../auth/open-session.ts';
import { HttpError, parseBody } from '../http.ts';
import type { PasswordResetRepository } from '../repositories/password-resets.ts';
import type { User, UserRepository } from '../repositories/users.ts';

/** Registers the routes with which the administrator manages the other accounts. */
export function registerAccountsRoutes(
  app: FastifyInstance,
  users: UserRepository,
  passwordResets: PasswordResetRepository,
): void {
  /**
   * The administrator cannot lock themselves out, nor change their own password without typing
   * the current one.
   */
  function findManageable(id: string): User {
    const user = users.findById(id);
    if (!user) throw new HttpError(404, 'not_found', 'Unknown account');
    if (user.role === 'admin') {
      throw new HttpError(409, 'administrator_account', 'Not possible for an administrator');
    }
    return user;
  }

  app.get('/api/admin/accounts', (): ManagedAccounts =>
    users.list().map((user) => ({
      ...toAccount(user),
      disabled: user.disabled,
      createdAt: user.createdAt.toISOString(),
    })),
  );

  app.put<{ Params: { id: string } }>('/api/admin/accounts/:id', (request, reply) => {
    const { disabled } = parseBody(accountUpdateRequestSchema, request.body);
    users.setDisabled(findManageable(request.params.id).id, disabled);
    return reply.code(204).send();
  });

  app.post<{ Params: { id: string } }>(
    '/api/admin/accounts/:id/password-reset',
    (request, reply): CreatedPasswordReset => {
      const user = findManageable(request.params.id);
      if (user.disabled) throw new HttpError(409, 'account_disabled', 'The account is disabled');
      const { token, expiresAt } = passwordResets.create(user.id);
      reply.code(201);
      return { token, expiresAt: expiresAt.toISOString() };
    },
  );
}
