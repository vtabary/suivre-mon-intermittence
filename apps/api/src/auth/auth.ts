import { lte, schema, type DatabaseConnection } from '@smi/db';
import { passwordMaxLength, passwordMinLength } from '@smi/schemas';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin } from 'better-auth/plugins/admin';
import { hashPassword, verifyPassword } from './password.ts';

/** A session ends when it has not been used for this long. */
export const sessionLifetime = 30 * 24 * 60 * 60 * 1000;

export type Auth = ReturnType<typeof createAuth>;
type ActiveSession = Auth['$Infer']['Session'];
export type User = ActiveSession['user'];
export type Session = ActiveSession['session'];

export interface AuthOptions {
  database: DatabaseConnection;
  /** Signs the cookies. Without it, the tokens stored in the database are useless. */
  secret: string;
  logError?: ((message: string) => void) | undefined;
}

/**
 * Configures Better Auth. Its own HTTP routes are deliberately not exposed: the application calls
 * it from its routes, which decide what is allowed.
 */
export function createAuth({ database, secret, logError }: AuthOptions) {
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
    databaseHooks: {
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
      ipAddress: { disableIpTracking: true },
      database: { generateId: 'uuid' },
    },
    plugins: [admin({ defaultRole: 'member' })],
  });
}
