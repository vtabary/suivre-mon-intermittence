import {
  passkeyCreationRequestSchema,
  passkeyRegistrationSchema,
  passkeySignInRequestSchema,
  type PasskeyOptions,
  type Passkeys,
  type SessionState,
} from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { AttemptLimiter, networkOf, tooManyAttempts } from '../auth/attempt-limiter.ts';
import type { Auth } from '../auth/auth.ts';
import { requireAuthentication } from '../auth/guard.ts';
import { callLibrary } from '../auth/library.ts';
import type { PasskeyConfig } from '../auth/passkey-config.ts';
import type { PasswordConfirmations } from '../auth/password-confirmations.ts';
import { toAccount } from '../auth/sign-in.ts';
import { HttpError, parseBody } from '../http.ts';
import type { SecondFactorRepository } from '../repositories/second-factors.ts';
import type { UserRepository } from '../repositories/users.ts';

/** Registers the routes of the passkeys, if the public address allows them. */
export function registerPasskeyRoutes(
  app: FastifyInstance,
  auth: Auth,
  passkeys: PasskeyConfig | undefined,
  users: UserRepository,
  secondFactors: SecondFactorRepository,
  confirmations: PasswordConfirmations,
): void {
  if (!passkeys) return;
  const config = { public: true };
  // Each request writes to the database, and allows a single attempt.
  const signInAttempts = new AttemptLimiter(30, 15 * 60 * 1000);

  app.post(
    '/api/passkeys/sign-in/options',
    { config },
    async (request, reply): Promise<PasskeyOptions> => {
      const wait = signInAttempts.record(networkOf(request.ip));
      if (wait > 0) throw tooManyAttempts(reply, wait);
      const options = await callLibrary(request, reply, (options) =>
        auth.api.generatePasskeyAuthenticationOptions(options),
      );
      return { ...options };
    },
  );

  app.post('/api/passkeys/sign-in', { config }, async (request, reply): Promise<SessionState> => {
    const { credential } = parseBody(passkeySignInRequestSchema, request.body);
    const { user } = await callLibrary(request, reply, (options) =>
      auth.api.verifyPasskeyAuthentication({ body: { response: credential }, ...options }),
    );
    return { status: 'signed-in', account: toAccount(user) };
  });

  app.get('/api/account/passkeys', (request): Passkeys =>
    secondFactors
      .listPasskeys(requireAuthentication(request).user.id)
      .map(({ id, name, createdAt }) => ({
        id,
        name: name ?? '',
        createdAt: createdAt.toISOString(),
      })),
  );

  app.post('/api/account/passkeys/options', async (request, reply): Promise<PasskeyOptions> => {
    const { user } = requireAuthentication(request);
    const { password } = parseBody(passkeyCreationRequestSchema, request.body);
    // A passkey outlives the session: an unattended device must not be enough to add one.
    if (users.signInProviders(user.id).includes('credential')) {
      await confirmations.run(reply, user.id, () =>
        callLibrary(request, reply, (options) =>
          auth.api.verifyPassword({ body: { password: password ?? '' }, ...options }),
        ),
      );
    }
    const options = await callLibrary(request, reply, (options) =>
      auth.api.generatePasskeyRegistrationOptions(options),
    );
    return { ...options };
  });

  app.post('/api/account/passkeys', async (request, reply) => {
    const { credential, name } = parseBody(passkeyRegistrationSchema, request.body);
    await callLibrary(request, reply, (options) =>
      auth.api.verifyPasskeyRegistration({ body: { response: credential, name }, ...options }),
    );
    return reply.code(204).send();
  });

  app.delete<{ Params: { id: string } }>('/api/account/passkeys/:id', (request, reply) => {
    const { user } = requireAuthentication(request);
    if (!secondFactors.deletePasskey(user.id, request.params.id)) {
      throw new HttpError(404, 'not_found', 'Unknown passkey');
    }
    return reply.code(204).send();
  });
}
