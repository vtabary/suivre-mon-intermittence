import { instanceSettingsSchema, type InstanceSettings, type SignInOptions } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import type { Oidc } from '../auth/oidc.ts';
import { parseBody } from '../http.ts';
import type { SettingsRepository } from '../repositories/settings.ts';

/** Registers the settings of the instance, and the part of them that visitors need. */
export function registerSettingsRoutes(
  app: FastifyInstance,
  settings: SettingsRepository,
  oidc: Oidc | undefined,
): void {
  app.get('/api/sign-in-options', { config: { public: true } }, (): SignInOptions => {
    const { openRegistration, hidePasswordSignIn } = settings.read();
    return {
      openRegistration,
      // The form comes back by itself if the provider is removed from the configuration.
      hidePasswordSignIn: hidePasswordSignIn && oidc !== undefined,
      oidc: oidc ? { label: oidc.config.label } : null,
    };
  });

  app.get('/api/admin/settings', (): InstanceSettings => settings.read());

  app.put('/api/admin/settings', (request): InstanceSettings => {
    settings.update(parseBody(instanceSettingsSchema, request.body));
    return settings.read();
  });
}
