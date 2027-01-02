import { withoutQueryValues, type DatabaseConnection } from '@smi/db';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { createAuth } from './auth/auth.ts';
import { Captcha } from './auth/captcha.ts';
import { registerGuard } from './auth/guard.ts';
import type { OidcConfig } from './auth/oidc-config.ts';
import type { PasskeyConfig } from './auth/passkey-config.ts';
import { PasswordResets } from './auth/password-resets.ts';
import type { TurnstileConfig } from './auth/turnstile.ts';
import type { EmailConfig } from './email/email-config.ts';
import { Emails } from './email/emails.ts';
import type { MatomoConfig } from './matomo.ts';
import { ContractRepository } from './repositories/contracts.ts';
import { CreditedPeriodRepository } from './repositories/credited-periods.ts';
import { EmployerRepository } from './repositories/employers.ts';
import { EntitlementRepository } from './repositories/entitlements.ts';
import { InvitationRepository } from './repositories/invitations.ts';
import { LegalNoticeRepository } from './repositories/legal-notice.ts';
import { OnboardingRepository } from './repositories/onboarding.ts';
import { ProfileRepository } from './repositories/profiles.ts';
import { SecondFactorRepository } from './repositories/second-factors.ts';
import { SettingsRepository } from './repositories/settings.ts';
import { UserRepository } from './repositories/users.ts';
import { registerAccountRoutes } from './routes/account.ts';
import { registerAccountsRoutes } from './routes/accounts.ts';
import { registerAuthRoutes } from './routes/auth.ts';
import { registerCaptchaRoutes } from './routes/captcha.ts';
import { registerContractRoutes } from './routes/contracts.ts';
import { registerCreditedPeriodRoutes } from './routes/credited-periods.ts';
import { registerEmailRoutes } from './routes/emails.ts';
import { registerEmployerRoutes } from './routes/employers.ts';
import { registerEntitlementRoutes } from './routes/entitlements.ts';
import { registerHealthRoute } from './routes/health.ts';
import { registerInvitationRoutes } from './routes/invitations.ts';
import { registerLegalNoticeRoutes } from './routes/legal-notice.ts';
import { registerOnboardingRoutes } from './routes/onboarding.ts';
import { registerPasswordResetRoutes } from './routes/password-resets.ts';
import { registerProfileRoutes } from './routes/profile.ts';
import { registerSettingsRoutes } from './routes/settings.ts';
import { registerSecurityHeaders } from './security-headers.ts';
import { registerWeb } from './web.ts';

export interface AppOptions {
  database: DatabaseConnection;
  /** Key that signs the cookies and encrypts the secrets of the authenticator applications. */
  secret: string;
  /** Folder of the built interface. Without it, only the API is served. */
  webFolder?: string | undefined;
  /** Addresses of the reverse proxies whose `X-Forwarded-*` headers can be believed. */
  trustedProxies?: string[] | undefined;
  /** Tells browsers that came over HTTPS to keep using it. On by default. */
  hsts?: boolean | undefined;
  /** Provider of OpenID Connect. Without it, people only sign in with a password. */
  oidc?: OidcConfig | undefined;
  /** Address at which passkeys work. Without it, they are not offered. */
  passkeys?: PasskeyConfig | undefined;
  /** Mail server. Without it, the administrator hands over the links. */
  email?: EmailConfig | undefined;
  /** Checks the captcha. Without it, browsers do some computation instead. */
  turnstile?: TurnstileConfig | undefined;
  /** Counts the pages opened. Without it, nothing is measured. */
  matomo?: MatomoConfig | undefined;
  /** Zero bits asked by each puzzle of the captcha. The tests lower it to stay fast. */
  captchaDifficulty?: number | undefined;
  logger?: FastifyServerOptions['logger'];
}

/** Builds the server without listening, so tests can send requests to it directly. */
export function buildApp({
  database,
  secret,
  webFolder,
  trustedProxies = [],
  hsts = true,
  oidc,
  passkeys,
  email: emailConfig,
  turnstile,
  matomo,
  captchaDifficulty,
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
    turnstile,
    users,
    invitations,
    settings,
    emails,
    logError,
  });
  const captcha = new Captcha(settings, { turnstile, difficulty: captchaDifficulty });
  const passwordResets = new PasswordResets(auth, users);

  app.setErrorHandler((error) => {
    // The default handler writes the error to the logs, and sends its message to the browser.
    throw withoutQueryValues(error);
  });
  if (emails) app.addHook('onClose', () => emails.close());

  registerSecurityHeaders(app, {
    hsts,
    hasTurnstile: turnstile !== undefined,
    matomoEndpoint: matomo?.endpoint,
  });
  registerGuard(app, auth, { hasEmails: emails !== undefined });
  registerHealthRoute(app, database);
  registerCaptchaRoutes(app, captcha);
  registerAuthRoutes(app, auth, { oidc, hasPasskeys: passkeys !== undefined, captcha });
  registerAccountRoutes(app, auth, users, oidc);
  registerPasswordResetRoutes(app, passwordResets);
  registerInvitationRoutes(app, invitations, emails);
  registerAccountsRoutes(app, users, secondFactors, passwordResets);
  registerSettingsRoutes(app, settings, users, {
    oidc,
    passkeys,
    hasEmails: emails !== undefined,
    hasTurnstile: turnstile !== undefined,
    matomo,
  });
  registerLegalNoticeRoutes(app, new LegalNoticeRepository(database.db));
  registerEmailRoutes(app, emails);
  registerProfileRoutes(app, new ProfileRepository(database.db));
  registerOnboardingRoutes(app, new OnboardingRepository(database.db));
  registerEmployerRoutes(app, new EmployerRepository(database.db));
  registerContractRoutes(app, new ContractRepository(database.db));
  registerCreditedPeriodRoutes(app, new CreditedPeriodRepository(database.db));
  registerEntitlementRoutes(app, new EntitlementRepository(database.db));
  if (webFolder !== undefined) registerWeb(app, webFolder);
  return app;
}
