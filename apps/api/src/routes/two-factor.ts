import {
  passwordConfirmationSchema,
  twoFactorActivationSchema,
  twoFactorCodeSchema,
  type BackupCodes,
  type SessionState,
  type TwoFactorSetup,
} from '@smi/schemas';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Auth } from '../auth/auth.ts';
import { authenticate, requireAuthentication } from '../auth/guard.ts';
import type { PasswordConfirmations } from '../auth/password-confirmations.ts';
import { toAccount } from '../auth/sign-in.ts';
import type { TwoFactor } from '../auth/two-factor.ts';
import { HttpError, parseBody } from '../http.ts';
import type { UserRepository } from '../repositories/users.ts';

/** Registers the second step of a sign-in, and the management of the authenticator application. */
export function registerTwoFactorRoutes(
  app: FastifyInstance,
  auth: Auth,
  users: UserRepository,
  twoFactor: TwoFactor,
  confirmations: PasswordConfirmations,
): void {
  app.post(
    '/api/session/two-factor',
    { config: { public: true } },
    async (request, reply): Promise<SessionState> => {
      const code = parseBody(twoFactorCodeSchema, request.body);
      // The library does not limit the attempts of someone who is already signed in.
      const current = await authenticate(auth, request, reply);
      if (current) return { status: 'signed-in', account: toAccount(current.user) };
      return twoFactor.signIn(request, reply, code);
    },
  );

  /** Returns the author of a request, whose authenticator application must be on or off. */
  function requireState(request: FastifyRequest, enabled: boolean): { id: string } {
    const { user } = requireAuthentication(request);
    if (user.twoFactorEnabled === enabled) return user;
    throw enabled
      ? new HttpError(409, 'two_factor_disabled', 'No application protects the account')
      : new HttpError(409, 'two_factor_already_enabled', 'An application protects the account');
  }

  app.post('/api/account/two-factor', async (request, reply): Promise<TwoFactorSetup> => {
    const { password } = parseBody(passwordConfirmationSchema, request.body);
    const { id } = requireState(request, false);
    if (!users.signInProviders(id).includes('credential')) {
      throw new HttpError(409, 'password_required', 'The account has no password');
    }
    const setup = await confirmations.run(reply, id, () =>
      twoFactor.prepare(request, reply, password),
    );
    reply.code(201);
    return setup;
  });

  app.put('/api/account/two-factor', async (request, reply) => {
    const { code } = parseBody(twoFactorActivationSchema, request.body);
    const { id } = requireState(request, false);
    await twoFactor.activate(request, reply, id, code);
    return reply.code(204).send();
  });

  // Not a `DELETE`, whose body can be lost on the way.
  app.post('/api/account/two-factor/disable', async (request, reply) => {
    const { password } = parseBody(passwordConfirmationSchema, request.body);
    const { id } = requireState(request, true);
    await confirmations.run(reply, id, () => twoFactor.disable(request, reply, password));
    return reply.code(204).send();
  });

  app.post('/api/account/two-factor/backup-codes', async (request, reply): Promise<BackupCodes> => {
    const { password } = parseBody(passwordConfirmationSchema, request.body);
    const { id } = requireState(request, true);
    const backupCodes = await confirmations.run(reply, id, () =>
      twoFactor.renewBackupCodes(request, reply, password),
    );
    return { backupCodes };
  });
}
