import type { FastifyInstance } from 'fastify';
import { AttemptLimiter, networkOf } from '../auth/attempt-limiter.ts';
import type { Auth } from '../auth/auth.ts';
import { forward } from '../auth/library.ts';
import { oidcCallbackPath, type OidcConfig } from '../auth/oidc-config.ts';
import { oidcProviderId } from '../auth/oidc.ts';
import { HttpError } from '../http.ts';

interface LibraryRoute {
  method?: 'GET';
  /** Works without a session. */
  public?: true;
  /** Requests accepted from a network every 15 minutes. */
  limit?: number;
  /** The address contains a secret, which must stay out of the logs. */
  hasSecret?: true;
}

/**
 * Routes of Better Auth that are open. It has many others, such as those that delete an account or
 * act on behalf of someone: a route that is missing here does not exist.
 */
const libraryRoutes: Record<string, LibraryRoute> = {
  '/session-state': { method: 'GET', public: true },
  '/sign-up/email': { public: true, limit: 10 },
  '/sign-in/email': { public: true, limit: 30 },
  // Public, so that signing out also works with an expired session.
  '/sign-out': { public: true },

  '/get-session': { method: 'GET' },
  '/list-sessions': { method: 'GET' },
  '/revoke-session': {},
  '/revoke-other-sessions': {},

  '/change-password': {},
  '/confirm-password': {},
  '/request-password-reset': { public: true, limit: 10 },
  '/reset-password': { public: true },
  '/send-verification-email': { limit: 3 },
  '/verify-email': { method: 'GET', hasSecret: true },

  '/two-factor/enable': {},
  '/two-factor/disable': {},
  '/two-factor/generate-backup-codes': {},
  '/two-factor/verify-totp': { public: true },
  '/two-factor/verify-backup-code': { public: true },

  '/admin/ban-user': {},
  '/admin/unban-user': {},
};

const passkeyRoutes: Record<string, LibraryRoute> = {
  // Each request writes to the database, and allows a single attempt.
  '/passkey/generate-authenticate-options': { method: 'GET', public: true, limit: 30 },
  '/passkey/verify-authentication': { public: true },
  '/passkey/generate-register-options': { method: 'GET' },
  '/passkey/verify-registration': {},
  '/passkey/list-user-passkeys': { method: 'GET' },
  '/passkey/delete-passkey': {},
};

const oidcRoutes: Record<string, LibraryRoute> = {
  '/sign-in/social': { public: true },
  '/link-social': {},
  '/unlink-account': {},
};

interface AuthRouteOptions {
  oidc: OidcConfig | undefined;
  hasPasskeys: boolean;
}

/** Opens the routes of Better Auth that the instance needs. */
export function registerAuthRoutes(
  app: FastifyInstance,
  auth: Auth,
  { oidc, hasPasskeys }: AuthRouteOptions,
): void {
  const routes = {
    ...libraryRoutes,
    ...(hasPasskeys && passkeyRoutes),
    ...(oidc && oidcRoutes),
  };
  for (const [path, { method = 'POST', limit, hasSecret, ...config }] of Object.entries(routes)) {
    const attempts = limit === undefined ? undefined : new AttemptLimiter(limit, 15 * 60 * 1000);
    app.route({
      method,
      url: `/api/auth${path}`,
      config,
      ...(hasSecret && { logLevel: 'warn' }),
      handler: (request, reply) => {
        if (attempts && attempts.record(networkOf(request.ip)) > 0) {
          throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts');
        }
        return forward(auth, path, request, reply);
      },
    });
  }

  if (!oidc) return;
  // Shorter than the address of the library, which contains the identifier of the provider.
  const callback = `/callback/${oidcProviderId(oidc)}`;
  const config = { public: true };
  app.get(oidcCallbackPath, { config, logLevel: 'warn' }, async (request, reply) => {
    await forward(auth, callback, request, reply);
    const location = URL.parse(String(reply.getHeader('location')), 'http://localhost');
    const error = location?.searchParams.get('error');
    if (error) request.log.warn({ error }, 'Sign-in with OpenID Connect failed');
    return reply;
  });
}
