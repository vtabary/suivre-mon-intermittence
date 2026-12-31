import { passkey } from '@better-auth/passkey';
import { lte, type DatabaseConnection } from '@smi/db';
import { oidcFailurePath, passwordMaxLength, passwordMinLength } from '@smi/schemas';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError } from 'better-auth/api';
import { admin } from 'better-auth/plugins/admin';
import { twoFactor } from 'better-auth/plugins/two-factor';
import { emailConfirmationLifetime, emailedPasswordResetLifetime } from '../email/emails.ts';
import { libraryUrl } from './library.ts';
import { readLinkToken } from './link-token.ts';
import type { OidcConfig } from './oidc-config.ts';
import { oidcProviderId, oidcSignIn } from './oidc.ts';
import type { PasskeyConfig } from './passkey-config.ts';
import { hashPassword, verifyPassword } from './password.ts';
import { instanceRules, type RuleOptions } from './rules.ts';
import { turnstileCheck, type TurnstileConfig } from './turnstile.ts';

/** A session ends when it has not been used for this long. */
export const sessionLifetime = 30 * 24 * 60 * 60 * 1000;

export type Auth = ReturnType<typeof createAuth>;
type ActiveSession = Auth['$Infer']['Session'];
export type User = ActiveSession['user'];
export type Session = ActiveSession['session'];

// The application only needs to know who signs in, not to act on their behalf at the provider.
const forgetTokens = () =>
  Promise.resolve({
    data: {
      accessToken: null,
      refreshToken: null,
      idToken: null,
      accessTokenExpiresAt: null,
      refreshTokenExpiresAt: null,
      scope: null,
    },
  });

export interface AuthOptions extends RuleOptions {
  database: DatabaseConnection;
  /**
   * Signs the cookies, and encrypts the secrets of the authenticator applications. Without it, the
   * tokens stored in the database are useless.
   */
  secret: string;
  /** Provider of OpenID Connect. */
  oidc?: OidcConfig | undefined;
  /** Where passkeys work. */
  passkeys?: PasskeyConfig | undefined;
  /** Checks the public forms when the captcha is on. */
  turnstile?: TurnstileConfig | undefined;
  logError?: ((message: string) => void) | undefined;
}

/** Configures Better Auth. Only the routes listed in `routes/auth.ts` are open. */
export function createAuth(options: AuthOptions) {
  const { database, secret, oidc, passkeys, turnstile, settings, emails, logError } = options;
  const { db, provider } = database;
  const { tables } = db;
  return betterAuth({
    appName: 'Suivre mon intermittence',
    baseURL: libraryUrl,
    secret,
    database: drizzleAdapter(db, { provider, schema: tables }),
    telemetry: { enabled: false },
    logger: {
      level: 'error',
      log: (_level, message) => {
        // Drizzle adds the values of the query that failed, which can be personal or secret.
        logError?.(message.split('\nparams: ')[0] ?? '');
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: passwordMinLength,
      maxPasswordLength: passwordMaxLength,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: emailedPasswordResetLifetime / 1000,
      ...(emails && {
        sendResetPassword: ({ user, token }) => emails.sendPasswordReset(user, token),
      }),
      password: {
        hash: hashPassword,
        verify: ({ hash, password }) => verifyPassword(password, hash),
      },
    },
    ...(emails && {
      emailVerification: {
        sendOnSignUp: true,
        expiresIn: emailConfirmationLifetime / 1000,
        sendVerificationEmail: async ({ user, token }) => {
          // Nobody waits for this one: the answer does not tell whether it was sent.
          const newEmail = readLinkToken(token)?.updateTo;
          if (newEmail !== undefined) {
            await emails.sendEmailChange(newEmail, token);
            return;
          }
          // The invitation can have confirmed the address.
          if (user.emailVerified || (await emails.sendConfirmation(user.email, token))) return;
          const message = 'The mail server did not accept the message';
          throw new APIError('BAD_GATEWAY', { code: 'EMAIL_NOT_SENT', message });
        },
      },
    }),
    session: {
      expiresIn: sessionLifetime / 1000,
      // Avoids writing to the database on every request.
      updateAge: 60 * 60,
    },
    verification: { storeIdentifier: 'hashed' },
    account: {
      // Encrypted in the browser: strangers who start a sign-in do not fill the database.
      storeStateStrategy: 'cookie',
      updateAccountOnSignIn: false,
      accountLinking: {
        // An address proves nothing: only a signed-in person links their account.
        disableImplicitLinking: true,
        allowDifferentEmails: true,
        trustedProviders: oidc ? [oidcProviderId(oidc)] : [],
      },
    },
    databaseHooks: {
      account: { create: { before: forgetTokens }, update: { before: forgetTokens } },
      session: {
        create: {
          // Only used to limit the attempts, and not worth keeping.
          before: (session) => Promise.resolve({ data: { ...session, ipAddress: null } }),
          // The library only removes an expired session when its own device comes back.
          after: async () => {
            await db.delete(tables.session).where(lte(tables.session.expiresAt, new Date()));
          },
        },
      },
    },
    // Page of the interface that explains a failed exchange with the provider.
    onAPIError: { errorURL: oidcFailurePath },
    // Limits of the library, per network. By default, they only apply in production.
    rateLimit: {
      enabled: true,
      // Checks a password, but the library only limits the other routes that do.
      customRules: { '/delete-user': { window: 10, max: 3 } },
    },
    advanced: {
      // The guard does it for the whole API. The library would compare with its own address.
      disableCSRFCheck: true,
      // Pages to return to after a provider. Written here because tests would do without it.
      disableOriginCheck: false,
      // The time it takes reveals nothing, and a mail server that is down delays nobody.
      ...(emails && { backgroundTasks: { handler: () => undefined } }),
      cookiePrefix: 'smi',
      // Added according to each request: a local network has no HTTPS. See `library.ts`.
      useSecureCookies: false,
      defaultCookieAttributes: { path: '/api', httpOnly: true, sameSite: 'strict' },
      // Needed when the provider sends the browser back, which is a navigation between websites.
      cookies: { oauth_state: { attributes: { sameSite: 'lax' } } },
      database: { generateId: 'uuid' },
    },
    plugins: [
      turnstileCheck(turnstile, settings),
      instanceRules(options),
      admin({ defaultRole: 'member' }),
      oidcSignIn(oidc),
      twoFactor(),
      passkey({
        ...(passkeys && { rpID: passkeys.domain, origin: passkeys.origin }),
        // Signing in with a passkey asks for nothing else: the device must know the account, and
        // check a fingerprint, a face or a PIN.
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        advanced: { webAuthnChallengeCookie: 'passkey' },
      }),
    ],
  });
}
