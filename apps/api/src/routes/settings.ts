import {
  instanceSettingsSchema,
  type InstanceSettings,
  type OidcStatus,
  type SignInOptions,
} from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import type { OidcConfig } from '../auth/oidc-config.ts';
import { oidcProviderId, readOidcStatus } from '../auth/oidc.ts';
import type { PasskeyConfig } from '../auth/passkey-config.ts';
import { parseBody } from '../http.ts';
import type { MatomoConfig } from '../matomo.ts';
import type { SettingsRepository } from '../repositories/settings.ts';
import type { UserRepository } from '../repositories/users.ts';

interface Features {
  oidc: OidcConfig | undefined;
  passkeys: PasskeyConfig | undefined;
  hasEmails: boolean;
  hasTurnstile: boolean;
  matomo: MatomoConfig | undefined;
}

/** Registers the settings of the instance, and the part of them that visitors need. */
export function registerSettingsRoutes(
  app: FastifyInstance,
  settings: SettingsRepository,
  users: UserRepository,
  { oidc, passkeys, hasEmails, hasTurnstile, matomo }: Features,
): void {
  app.get(
    '/api/sign-in-options',
    { config: { public: true } },
    async (): Promise<SignInOptions> => {
      const { openRegistration, captcha } = await settings.read();
      return {
        setupRequired: await users.isEmpty(),
        openRegistration,
        captcha,
        turnstile: hasTurnstile,
        oidc: oidc ? { label: oidc.label, providerId: oidcProviderId(oidc) } : null,
        emailEnabled: hasEmails,
        passkeyOrigin: passkeys?.origin ?? null,
        matomo: matomo ?? null,
      };
    },
  );

  app.get('/api/admin/settings', (): Promise<InstanceSettings> => settings.read());

  app.put('/api/admin/settings', async (request): Promise<InstanceSettings> => {
    await settings.update(parseBody(instanceSettingsSchema, request.body));
    return settings.read();
  });

  app.get('/api/admin/oidc', async (_request, reply) => {
    const status: OidcStatus = oidc ? await readOidcStatus(oidc) : null;
    // Fastify would send an empty body instead of `null`.
    return reply.type('application/json').send(JSON.stringify(status));
  });
}
