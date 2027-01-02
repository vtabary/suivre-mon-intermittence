import type { FastifyInstance } from 'fastify';
import type { Auth } from '../auth/auth.ts';
import type { Captcha } from '../auth/captcha.ts';
import { forward } from '../auth/library.ts';
import { oidcCallbackPath, type OidcConfig } from '../auth/oidc-config.ts';
import { oidcProviderId } from '../auth/oidc.ts';

interface LibraryRoute {
  method?: 'GET';
  /** Works without a session. */
  public?: true;
  /** Works before the address is confirmed: helps to confirm it, or to correct it. */
  unconfirmed?: true;
  /** The address contains a secret, which must stay out of the logs. */
  hasSecret?: true;
  /** Sent by a form that robots can find. The administrator chooses whether to protect them. */
  hasCaptcha?: true;
}

/**
 * Routes of Better Auth that are open. It has many others, such as those that act on behalf
 * of someone: a route that is missing here does not exist.
 */
const libraryRoutes: Record<string, LibraryRoute> = {
  // Answers `null` without a session.
  '/get-session': { method: 'GET', public: true },
  '/sign-up/email': { public: true, hasCaptcha: true },
  '/sign-in/email': { public: true, hasCaptcha: true },
  // Public, so that signing out also works with an expired session.
  '/sign-out': { public: true },

  '/list-sessions': { method: 'GET' },
  '/revoke-session': {},
  '/revoke-other-sessions': {},

  '/change-password': {},
  '/change-email': { unconfirmed: true },
  '/delete-user': {},
  '/request-password-reset': { public: true, hasCaptcha: true },
  '/reset-password': { public: true },
  '/send-verification-email': { unconfirmed: true },
  '/verify-email': { method: 'GET', unconfirmed: true, hasSecret: true },

  '/two-factor/enable': {},
  '/two-factor/disable': {},
  '/two-factor/generate-backup-codes': {},
  '/two-factor/verify-totp': { public: true },
  '/two-factor/verify-backup-code': { public: true },

  '/admin/ban-user': {},
  '/admin/unban-user': {},
};

const passkeyRoutes: Record<string, LibraryRoute> = {
  '/passkey/generate-authenticate-options': { method: 'GET', public: true },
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
  captcha: Captcha;
}

/** Opens the routes of Better Auth that the instance needs. */
export function registerAuthRoutes(
  app: FastifyInstance,
  auth: Auth,
  { oidc, hasPasskeys, captcha }: AuthRouteOptions,
): void {
  const routes = {
    ...libraryRoutes,
    ...(hasPasskeys && passkeyRoutes),
    ...(oidc && oidcRoutes),
  };
  for (const [path, route] of Object.entries(routes)) {
    const { method = 'POST', hasSecret, hasCaptcha, ...config } = route;
    app.route({
      method,
      url: `/api/auth${path}`,
      config,
      ...(hasSecret && { logLevel: 'warn' }),
      // Before the library, whose limits do not count a request that is sent again with a proof.
      ...(hasCaptcha && { preHandler: (request) => captcha.require(request) }),
      handler: (request, reply) => forward(auth, path, request, reply),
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
