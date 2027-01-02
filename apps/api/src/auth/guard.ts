import { mustConfirmEmail } from '@smi/schemas';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { HttpError } from '../http.ts';
import type { Auth, Session, User } from './auth.ts';
import { callLibrary } from './library.ts';

export interface Authentication {
  session: Session;
  user: User;
}

declare module 'fastify' {
  interface FastifyContextConfig {
    /** Lets a route of the API answer without a session. */
    public?: boolean;
    /** Also answers to someone who still has to confirm their address. */
    unconfirmed?: boolean;
  }
  interface FastifyRequest {
    authentication: Authentication | null;
  }
}

/** Finds who sends the request, and extends their session. */
export async function authenticate(
  auth: Auth,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<Authentication | null> {
  if (request.headers.cookie === undefined) return null;
  const found = await callLibrary(request, reply, (options) => auth.api.getSession(options));
  // Disabling an account deletes its sessions. This also stops one opened at the same moment.
  return found && !found.user.banned ? found : null;
}

/** Returns the author of a request to a protected route. */
export function requireAuthentication(request: FastifyRequest): Authentication {
  if (!request.authentication) {
    throw new HttpError(401, 'UNAUTHORIZED', 'A session is required');
  }
  return request.authentication;
}

const adminRoute = /^\/api\/(auth\/)?admin(\/|$)/;

/** Tells whether a browser sends the request on behalf of another website. */
function isCrossOrigin({ headers, host }: FastifyRequest): boolean {
  // Browsers only send this header over HTTPS or to the local machine.
  const site = headers['sec-fetch-site'];
  if (site !== undefined) return site !== 'same-origin' && site !== 'none';
  if (headers.origin === undefined) return false;
  const origin = URL.parse(headers.origin);
  // Read the same way as the origin, which leaves out the default port.
  return !origin || origin.host !== URL.parse(`${origin.protocol}//${host}`)?.host;
}

/**
 * Protects the whole API. A route needs a session unless it is explicitly declared public, so
 * forgetting the setting closes a route instead of exposing it. Everything under `/api/admin` is
 * reserved for administrators, as well as the routes of the library that manage accounts. When the
 * instance sends e-mails, the address must be confirmed first, except for the routes that help to
 * do it.
 */
export function registerGuard(
  app: FastifyInstance,
  auth: Auth,
  { hasEmails }: { hasEmails: boolean },
): void {
  app.decorateRequest('authentication', null);

  // Runs before the body is read.
  app.addHook('preParsing', async (request, reply) => {
    // The path of the route, not of the request, which can be written in several ways.
    const { url, config } = request.routeOptions;
    if (request.is404 || !url?.startsWith('/api')) return;

    // Personal data must not stay in the caches of the browser or of a proxy.
    reply.header('cache-control', 'no-store');

    if (!['GET', 'HEAD'].includes(request.method) && isCrossOrigin(request)) {
      throw new HttpError(403, 'CROSS_ORIGIN', 'Requests from other websites are refused');
    }
    if (config.public) return;
    request.authentication = await authenticate(auth, request, reply);
    const { user } = requireAuthentication(request);
    if (adminRoute.test(url) && user.role !== 'admin') {
      throw new HttpError(403, 'FORBIDDEN', 'Only an administrator can do this');
    }
    const role = user.role === 'admin' ? 'admin' : 'member';
    const isWaiting = hasEmails && mustConfirmEmail({ role, emailConfirmed: user.emailVerified });
    if (isWaiting && !config.unconfirmed) {
      throw new HttpError(403, 'EMAIL_NOT_CONFIRMED', 'The address must be confirmed first');
    }
  });
}
