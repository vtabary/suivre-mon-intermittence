import type { SignInMethods } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import type { Auth } from '../auth/auth.ts';
import { requireAuthentication } from '../auth/guard.ts';
import type { OidcConfig } from '../auth/oidc-config.ts';
import { oidcProviderId } from '../auth/oidc.ts';
import type { UserRepository } from '../repositories/users.ts';

/** Registers what the library does not tell people about their own account. */
export function registerAccountRoutes(
  app: FastifyInstance,
  auth: Auth,
  users: UserRepository,
  oidc: OidcConfig | undefined,
): void {
  app.get('/api/account/sign-in-methods', async (request): Promise<SignInMethods> => {
    const { user } = requireAuthentication(request);
    const linked = oidc && (await users.findIdentity(user.id, oidcProviderId(oidc)));
    let twoFactor: SignInMethods['twoFactor'] = null;
    if (user.twoFactorEnabled) {
      const { backupCodes } = await auth.api.viewBackupCodes({ body: { userId: user.id } });
      twoFactor = { backupCodesLeft: backupCodes.length };
    }
    return {
      password: (await users.findPassword(user.id)) !== undefined,
      oidc: oidc ? { label: oidc.label, accountId: linked?.id ?? null } : null,
      twoFactor,
    };
  });
}
