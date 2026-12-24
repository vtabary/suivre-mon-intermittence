import type { DatabaseConnection } from '@smi/db';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { createAuth, type AuthOptions } from './auth/auth.ts';
import { registerGuard } from './auth/guard.ts';
import type { OidcConfig } from './auth/oidc-config.ts';
import type { PasskeyConfig } from './auth/passkey-config.ts';
import { PasswordConfirmations } from './auth/password-confirmations.ts';
import { TwoFactor } from './auth/two-factor.ts';
import { EmailConfirmations } from './auth/email-confirmations.ts';
import { Oidc } from './auth/oidc.ts';
import { PasswordResets } from './auth/password-resets.ts';
import type { EmailConfig } from './email/email-config.ts';
import { Emails } from './email/emails.ts';
import { InvitationRepository } from './repositories/invitations.ts';
import { SecondFactorRepository } from './repositories/second-factors.ts';
import { SettingsRepository } from './repositories/settings.ts';
import { UserRepository } from './repositories/users.ts';
import { registerAccountRoutes } from './routes/account.ts';
import { registerAccountsRoutes } from './routes/accounts.ts';
import { registerEmailRoutes } from './routes/emails.ts';
import { registerHealthRoute } from './routes/health.ts';
import { registerInvitationRoutes } from './routes/invitations.ts';
import { registerOidcRoutes } from './routes/oidc.ts';
import { registerPasskeyRoutes } from './routes/passkeys.ts';
import { registerPasswordResetRoutes } from './routes/password-resets.ts';
import { registerSessionRoutes } from './routes/session.ts';
import { registerSettingsRoutes } from './routes/settings.ts';
import { registerTwoFactorRoutes } from './routes/two-factor.ts';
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
  oidc: oidcConfig,
  passkeys,
  email: emailConfig,
  logger = false,
}: AppOptions): FastifyInstance {
  const app = Fastify({ logger, trustProxy: trustedProxies.length > 0 && trustedProxies });
  const logError = (message: string) => {
    app.log.error(message);
  };
  const authOptions: AuthOptions = { database, secret, passkeys, logError };
  const auth = createAuth(authOptions);
  const users = new UserRepository(database.db);
  const invitations = new InvitationRepository(database.db);
  const secondFactors = new SecondFactorRepository(database.db);
  const twoFactor = new TwoFactor(auth);
  const passwordConfirmations = new PasswordConfirmations();
  const passwordResets = new PasswordResets(auth, users);
  const confirmations = new EmailConfirmations(auth, users);
  const emails =
    emailConfig && new Emails(emailConfig, users, passwordResets, confirmations, logError);
  const settings = new SettingsRepository(database.db);
  const oidc = oidcConfig && new Oidc(oidcConfig, authOptions, invitations, settings);

  if (emails) app.addHook('onClose', () => emails.close());

  registerGuard(app, auth);
  registerHealthRoute(app, database);
  registerSessionRoutes(app, auth, users, invitations, settings, twoFactor, emails);
  registerTwoFactorRoutes(app, auth, users, twoFactor, passwordConfirmations);
  registerPasskeyRoutes(app, auth, passkeys, users, secondFactors, passwordConfirmations);
  registerAccountRoutes(app, auth, users, passwordConfirmations, emails);
  registerPasswordResetRoutes(app, auth, users, passwordResets, emails);
  registerInvitationRoutes(app, invitations, emails);
  registerAccountsRoutes(app, auth, users, secondFactors, passwordResets);
  registerSettingsRoutes(app, settings, oidc, passkeys, emails);
  registerEmailRoutes(app, emails, confirmations);
  registerOidcRoutes(app, oidc, users, invitations, twoFactor);
  if (webFolder !== undefined) registerWeb(app, webFolder);
  return app;
}
