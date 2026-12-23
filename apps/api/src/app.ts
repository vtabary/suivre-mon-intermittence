import type { DatabaseConnection } from '@smi/db';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { createAuth, type AuthOptions } from './auth/auth.ts';
import { registerGuard } from './auth/guard.ts';
import type { OidcConfig } from './auth/oidc-config.ts';
import { EmailConfirmations } from './auth/email-confirmations.ts';
import { Oidc } from './auth/oidc.ts';
import { PasswordResets } from './auth/password-resets.ts';
import type { EmailConfig } from './email/email-config.ts';
import { Emails } from './email/emails.ts';
import { InvitationRepository } from './repositories/invitations.ts';
import { SettingsRepository } from './repositories/settings.ts';
import { UserRepository } from './repositories/users.ts';
import { registerAccountRoutes } from './routes/account.ts';
import { registerAccountsRoutes } from './routes/accounts.ts';
import { registerEmailRoutes } from './routes/emails.ts';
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
  /** Mail server. Without it, the administrator hands over the links. */
  email?: EmailConfig | undefined;
  logger?: FastifyServerOptions['logger'];
}

/** Builds the server without listening, so tests can send requests to it directly. */
export function buildApp({
  database,
  secret,
  webFolder,
  trustedProxies = [],
  oidc: oidcConfig,
  email: emailConfig,
  logger = false,
}: AppOptions): FastifyInstance {
  const app = Fastify({ logger, trustProxy: trustedProxies.length > 0 && trustedProxies });
  const logError = (message: string) => {
    app.log.error(message);
  };
  const authOptions: AuthOptions = { database, secret, logError };
  const auth = createAuth(authOptions);
  const users = new UserRepository(database.db);
  const invitations = new InvitationRepository(database.db);
  const passwordResets = new PasswordResets(auth, users);
  const confirmations = new EmailConfirmations(auth, users);
  const emails =
    emailConfig && new Emails(emailConfig, users, passwordResets, confirmations, logError);
  const settings = new SettingsRepository(database.db);
  const oidc = oidcConfig && new Oidc(oidcConfig, authOptions, invitations, settings);

  if (emails) app.addHook('onClose', () => emails.close());

  registerGuard(app, auth);
  registerHealthRoute(app, database);
  registerSessionRoutes(app, auth, users, invitations, settings, emails);
  registerAccountRoutes(app, auth, users, emails);
  registerPasswordResetRoutes(app, auth, users, passwordResets, emails);
  registerInvitationRoutes(app, invitations, emails);
  registerAccountsRoutes(app, auth, users, passwordResets);
  registerSettingsRoutes(app, settings, oidc, emails);
  registerEmailRoutes(app, emails, confirmations);
  registerOidcRoutes(app, oidc, users, invitations);
  if (webFolder !== undefined) registerWeb(app, webFolder);
  return app;
}
