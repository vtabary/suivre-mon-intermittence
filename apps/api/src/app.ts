import { DrizzleQueryError, type DatabaseConnection } from '@smi/db';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { createAuth } from './auth/auth.ts';
import { registerGuard } from './auth/guard.ts';
import type { OidcConfig } from './auth/oidc-config.ts';
import type { PasskeyConfig } from './auth/passkey-config.ts';
import { PasswordResets } from './auth/password-resets.ts';
import type { EmailConfig } from './email/email-config.ts';
import { Emails } from './email/emails.ts';
import { ContractRepository } from './repositories/contracts.ts';
import { EmployerRepository } from './repositories/employers.ts';
import { InvitationRepository } from './repositories/invitations.ts';
import { ProfileRepository } from './repositories/profiles.ts';
import { SecondFactorRepository } from './repositories/second-factors.ts';
import { SettingsRepository } from './repositories/settings.ts';
import { UserRepository } from './repositories/users.ts';
import { registerAccountRoutes } from './routes/account.ts';
import { registerAccountsRoutes } from './routes/accounts.ts';
import { registerAuthRoutes } from './routes/auth.ts';
import { registerContractRoutes } from './routes/contracts.ts';
import { registerEmailRoutes } from './routes/emails.ts';
import { registerEmployerRoutes } from './routes/employers.ts';
import { registerHealthRoute } from './routes/health.ts';
import { registerInvitationRoutes } from './routes/invitations.ts';
import { registerPasswordResetRoutes } from './routes/password-resets.ts';
import { registerProfileRoutes } from './routes/profile.ts';
import { registerSettingsRoutes } from './routes/settings.ts';
import { registerWeb } from './web.ts';

export interface AppOptions {
  database: DatabaseConnection;
  /** Key that signs the cookies and encrypts the secrets of the authenticator applications. */
  secret: string;
  /** Folder of the built interface. Without it, only the API is served. */
  webFolder?: string | undefined;
  /** Addresses of the reverse proxies whose `X-Forwarded-*` headers can be believed. */
  trustedProxies?: string[] | undefined;
  /** Provider of OpenID Connect. Without it, people only sign in with a password. */
  oidc?: OidcConfig | undefined;
  /** Address at which passkeys work. Without it, they are not offered. */
  passkeys?: PasskeyConfig | undefined;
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
  oidc,
  passkeys,
  email: emailConfig,
  logger = false,
}: AppOptions): FastifyInstance {
  const app = Fastify({ logger, trustProxy: trustedProxies.length > 0 && trustedProxies });
  const logError = (message: string) => {
    app.log.error(message);
  };
  const users = new UserRepository(database.db);
  const invitations = new InvitationRepository(database.db);
  const secondFactors = new SecondFactorRepository(database.db);
  const settings = new SettingsRepository(database.db);
  const emails = emailConfig && new Emails(emailConfig, logError);
  const auth = createAuth({
    database,
    secret,
    oidc,
    passkeys,
    users,
    invitations,
    settings,
    emails,
    logError,
  });
  const passwordResets = new PasswordResets(auth, users);

  app.setErrorHandler((error) => {
    // Drizzle adds the values of the query that failed, which can be personal or secret. They must
    // reach neither the logs nor the browser: the default handler gets the original error.
    throw error instanceof DrizzleQueryError && error.cause ? error.cause : error;
  });
  if (emails) app.addHook('onClose', () => emails.close());

  registerGuard(app, auth);
  registerHealthRoute(app, database);
  registerAuthRoutes(app, auth, { oidc, hasPasskeys: passkeys !== undefined });
  registerAccountRoutes(app, auth, users, oidc);
  registerPasswordResetRoutes(app, passwordResets);
  registerInvitationRoutes(app, invitations, emails);
  registerAccountsRoutes(app, users, secondFactors, passwordResets);
  registerSettingsRoutes(app, settings, users, { oidc, passkeys, hasEmails: emails !== undefined });
  registerEmailRoutes(app, emails);
  registerProfileRoutes(app, new ProfileRepository(database.db));
  registerEmployerRoutes(app, new EmployerRepository(database.db));
  registerContractRoutes(app, new ContractRepository(database.db));
  if (webFolder !== undefined) registerWeb(app, webFolder);
  return app;
}
