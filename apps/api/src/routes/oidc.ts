import {
  oidcSignInRequestSchema,
  type OidcRedirect,
  type OidcStatus,
  type SignInMethods,
} from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { requireAuthentication } from '../auth/guard.ts';
import { oidcCallbackPath } from '../auth/oidc-config.ts';
import type { Oidc } from '../auth/oidc.ts';
import type { TwoFactor } from '../auth/two-factor.ts';
import { HttpError, invalidInvitation, parseBody } from '../http.ts';
import type { InvitationRepository } from '../repositories/invitations.ts';
import type { UserRepository } from '../repositories/users.ts';

/** Registers the routes that depend on the OpenID Connect provider, if there is one. */
export function registerOidcRoutes(
  app: FastifyInstance,
  oidc: Oidc | undefined,
  users: UserRepository,
  invitations: InvitationRepository,
  twoFactor: TwoFactor,
): void {
  const config = { public: true };

  app.get('/api/admin/oidc', async (_request, reply) => {
    const status: OidcStatus = oidc ? await oidc.readStatus() : null;
    // Fastify would send an empty body instead of `null`.
    return reply.type('application/json').send(JSON.stringify(status));
  });

  app.get('/api/account/sign-in-methods', async (request): Promise<SignInMethods> => {
    const { user } = requireAuthentication(request);
    const providers = users.signInProviders(user.id);
    return {
      password: providers.includes('credential'),
      oidc: oidc ? { label: oidc.config.label, linked: providers.includes(oidc.providerId) } : null,
      twoFactor: user.twoFactorEnabled
        ? { backupCodesLeft: await twoFactor.countBackupCodes(user.id) }
        : null,
    };
  });

  if (!oidc) return;

  app.post('/api/oidc/sign-in', { config }, async (request, reply): Promise<OidcRedirect> => {
    const { invitationToken } = parseBody(oidcSignInRequestSchema, request.body);
    let invitationId: string | undefined;
    if (invitationToken !== undefined) {
      invitationId = invitations.find(invitationToken)?.id;
      if (invitationId === undefined) throw invalidInvitation();
    }
    return { url: await oidc.startSignIn(request, reply, invitationId) };
  });

  // The provider sends the browser back here, with a single-use code in the address.
  app.get(oidcCallbackPath, { config, logLevel: 'warn' }, async (request, reply) =>
    reply.redirect(await oidc.finish(request, reply)),
  );

  app.post('/api/account/oidc', async (request, reply): Promise<OidcRedirect> => ({
    url: await oidc.startLink(request, reply),
  }));

  app.delete('/api/account/oidc', (request, reply) => {
    const { user } = requireAuthentication(request);
    if (!users.unlinkProvider(user.id, oidc.providerId)) {
      throw new HttpError(409, 'password_required', 'The account has no password');
    }
    return reply.code(204).send();
  });
}
