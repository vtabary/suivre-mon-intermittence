import { instanceSettingsSchema, type InstanceSettings, type SignInOptions } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import type { Oidc } from '../auth/oidc.ts';
import type { PasskeyConfig } from '../auth/passkey-config.ts';
import type { Emails } from '../email/emails.ts';
import { parseBody } from '../http.ts';
import type { SettingsRepository } from '../repositories/settings.ts';

/** Registers the settings of the instance, and the part of them that visitors need. */
export function registerSettingsRoutes(
  app: FastifyInstance,
  settings: SettingsRepository,
  oidc: Oidc | undefined,
  passkeys: PasskeyConfig | undefined,
  emails: Emails | undefined,
): void {
  app.get('/api/sign-in-options', { config: { public: true } }, (): SignInOptions => {
    const { openRegistration } = settings.read();
    return {
      openRegistration,
      oidc: oidc ? { label: oidc.config.label } : null,
      emailEnabled: emails !== undefined,
      passkeyOrigin: passkeys?.origin ?? null,
    };
  });

  app.get('/api/admin/settings', (): InstanceSettings => settings.read());

  app.put('/api/admin/settings', (request): InstanceSettings => {
    settings.update(parseBody(instanceSettingsSchema, request.body));
    return settings.read();
  });
}
