import { passkey } from '@better-auth/passkey';
import { lte, schema, type DatabaseConnection } from '@smi/db';
import { passwordMaxLength, passwordMinLength } from '@smi/schemas';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin } from 'better-auth/plugins/admin';
import { genericOAuth, type GenericOAuthConfig } from 'better-auth/plugins/generic-oauth';
import { twoFactor } from 'better-auth/plugins/two-factor';
import type { PasskeyConfig } from './passkey-config.ts';
import { hashPassword, verifyPassword } from './password.ts';

/** A session ends when it has not been used for this long. */
export const sessionLifetime = 30 * 24 * 60 * 60 * 1000;

export type Auth = ReturnType<typeof createAuth>;
type ActiveSession = Auth['$Infer']['Session'];
export type User = ActiveSession['user'];
export type Session = ActiveSession['session'];

/** Throws to refuse the account that a first sign-in with OpenID Connect would create. */
export type AdmitUser = (user: { email: string }) => Promise<void>;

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

export interface AuthOptions {
  database: DatabaseConnection;
  /**
   * Signs the cookies, and encrypts the secrets of the authenticator applications. Without it, the
   * tokens stored in the database are useless.
   */
  secret: string;
  /** Signs in with OpenID Connect. See `oidc.ts`. */
  oidc?: { provider: GenericOAuthConfig; admitUser: AdmitUser } | undefined;
  /** Where passkeys work. The routes are missing without it. */
  passkeys?: PasskeyConfig | undefined;
  logError?: ((message: string) => void) | undefined;
}

/**
 * Configures Better Auth. Its own HTTP routes are deliberately not exposed: the application calls
 * it from its routes, which decide what is allowed.
 */
export function createAuth({ database, secret, oidc, passkeys, logError }: AuthOptions) {
  const { db } = database;
  return betterAuth({
    appName: 'Suivre mon intermittence',
    // Only used by the routes of the library and by its links, which are not exposed.
    baseURL: 'http://localhost',
    secret,
    database: drizzleAdapter(db, { provider: 'sqlite', schema }),
    telemetry: { enabled: false },
    logger: {
      level: 'error',
      log: (_level, message) => {
        logError?.(message);
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: passwordMinLength,
      maxPasswordLength: passwordMaxLength,
      revokeSessionsOnPasswordReset: true,
      password: {
        hash: hashPassword,
        verify: ({ hash, password }) => verifyPassword(password, hash),
      },
    },
    session: {
      expiresIn: sessionLifetime / 1000,
      // Avoids writing to the database on every request.
      updateAge: 60 * 60,
      // Listing the devices does not require a recent sign-in.
      freshAge: 0,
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
        trustedProviders: oidc ? [oidc.provider.providerId] : [],
      },
    },
    databaseHooks: {
      user: { create: { before: async (user) => oidc?.admitUser(user) } },
      account: { create: { before: forgetTokens }, update: { before: forgetTokens } },
      session: {
        create: {
          // The library only removes an expired session when its own device comes back.
          after: () => {
            db.delete(schema.session).where(lte(schema.session.expiresAt, new Date())).run();
            return Promise.resolve();
          },
        },
      },
    },
    // Attempts are limited by the routes, which also count them per account.
    rateLimit: { enabled: false },
    advanced: {
      cookiePrefix: 'smi',
      // Added according to each request: a local network has no HTTPS. See `library.ts`.
      useSecureCookies: false,
      defaultCookieAttributes: { path: '/api', httpOnly: true, sameSite: 'strict' },
      // Needed when the provider sends the browser back, which is a navigation between websites.
      cookies: { oauth_state: { attributes: { sameSite: 'lax' } } },
      ipAddress: { disableIpTracking: true },
      database: { generateId: 'uuid' },
    },
    plugins: [
      admin({ defaultRole: 'member' }),
      genericOAuth({ config: oidc ? [oidc.provider] : [] }),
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
