import type { DatabaseConnection } from '@smi/db';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { createAuth, type AuthOptions } from './auth/auth.ts';
import { registerGuard } from './auth/guard.ts';
import type { OidcConfig } from './auth/oidc-config.ts';
import { Oidc } from './auth/oidc.ts';
import { PasswordResets } from './auth/password-resets.ts';
import { InvitationRepository } from './repositories/invitations.ts';
import { SettingsRepository } from './repositories/settings.ts';
import { UserRepository } from './repositories/users.ts';
import { registerAccountRoutes } from './routes/account.ts';
import { registerAccountsRoutes } from './routes/accounts.ts';
import { registerHealthRoute } from './routes/health.ts';
import { registerInvitationRoutes } from './routes/invitations.ts';
import { registerOidcRoutes } from './routes/oidc.ts';
import { registerPasswordResetRoutes } from './routes/password-resets.ts';
import { registerSessionRoutes } from './routes/session.ts';
import { registerSettingsRoutes } from './routes/settings.ts';
import { registerWeb } from './web.ts';

export interface AppOptions {
  database: DatabaseConnection;
  /** Key that signs the cookies. */
  secret: string;
  /** Folder of the built interface. Without it, only the API is served. */
  webFolder?: string | undefined;
  /** Addresses of the reverse proxies whose `X-Forwarded-*` headers can be believed. */
  trustedProxies?: string[] | undefined;
  /** Provider of OpenID Connect. Without it, people only sign in with a password. */
  oidc?: OidcConfig | undefined;
  logger?: FastifyServerOptions['logger'];
}

/** Builds the server without listening, so tests can send requests to it directly. */
export function buildApp({
  database,
  secret,
  webFolder,
  trustedProxies = [],
  oidc: oidcConfig,
  logger = false,
}: AppOptions): FastifyInstance {
  const app = Fastify({ logger, trustProxy: trustedProxies.length > 0 && trustedProxies });
  const authOptions: AuthOptions = {
    database,
    secret,
    logError: (message) => {
      app.log.error(message);
    },
  };
  const auth = createAuth(authOptions);
  const users = new UserRepository(database.db);
  const invitations = new InvitationRepository(database.db);
  const passwordResets = new PasswordResets(auth, users);
  const settings = new SettingsRepository(database.db);
  const oidc = oidcConfig && new Oidc(oidcConfig, authOptions, invitations, settings);

  registerGuard(app, auth);
  registerHealthRoute(app, database);
  registerSessionRoutes(app, auth, users, invitations, settings);
  registerAccountRoutes(app, auth, users);
  registerPasswordResetRoutes(app, auth, passwordResets);
  registerInvitationRoutes(app, invitations);
  registerAccountsRoutes(app, auth, users, passwordResets);
  registerSettingsRoutes(app, settings, oidc);
  registerOidcRoutes(app, oidc, users, invitations);
  if (webFolder !== undefined) registerWeb(app, webFolder);
  return app;
}
