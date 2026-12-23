import fastifyCookie, { type CookieSerializeOptions } from '@fastify/cookie';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { HttpError } from '../http.ts';
import { sessionLifetime, type Session, type SessionRepository } from '../repositories/sessions.ts';
import type { User } from '../repositories/users.ts';

export interface Authentication {
  session: Session;
  user: User;
}

declare module 'fastify' {
  interface FastifyContextConfig {
    /** Lets a route of the API answer without a session. */
    public?: boolean;
  }
  interface FastifyRequest {
    authentication: Authentication | null;
  }
}

const cookieName = 'smi_session';

const cookieOptions: CookieSerializeOptions = {
  path: '/api',
  httpOnly: true,
  sameSite: 'strict',
  // Browsers ignore secure cookies on a local network without HTTPS.
  secure: 'auto',
};

export function sendSessionCookie(reply: FastifyReply, token: string): void {
  reply.setCookie(cookieName, token, { ...cookieOptions, maxAge: sessionLifetime / 1000 });
}

export function clearSessionCookie(reply: FastifyReply): void {
  reply.clearCookie(cookieName, cookieOptions);
}

export function readSessionToken(request: FastifyRequest): string | undefined {
  return request.cookies[cookieName];
}

/** Finds who sends the request, and extends their session. */
export function authenticate(
  request: FastifyRequest,
  reply: FastifyReply,
  sessions: SessionRepository,
): Authentication | null {
  const token = readSessionToken(request);
  const found = token ? sessions.use(token) : undefined;
  if (!token || !found) return null;
  if (found.renewed) sendSessionCookie(reply, token);
  return { session: found.session, user: found.user };
}

/** Returns the author of a request to a protected route. */
export function requireAuthentication(request: FastifyRequest): Authentication {
  if (!request.authentication) {
    throw new HttpError(401, 'unauthenticated', 'A session is required');
  }
  return request.authentication;
}

const adminRoute = /^\/api\/admin(\/|$)/;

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
 * reserved for administrators.
 */
export function registerGuard(app: FastifyInstance, sessions: SessionRepository): void {
  app.register(fastifyCookie);
  app.decorateRequest('authentication', null);

  // Runs once cookies are parsed, and before the body is read.
  app.addHook('preParsing', async (request, reply) => {
    // The path of the route, not of the request, which can be written in several ways.
    const { url, config } = request.routeOptions;
    if (request.is404 || !url?.startsWith('/api')) return;

    // Personal data must not stay in the caches of the browser or of a proxy.
    reply.header('cache-control', 'no-store');

    if (!['GET', 'HEAD'].includes(request.method) && isCrossOrigin(request)) {
      throw new HttpError(403, 'cross_origin', 'Requests from other websites are refused');
    }
    if (config.public) return;
    request.authentication = authenticate(request, reply, sessions);
    const { user } = requireAuthentication(request);
    if (adminRoute.test(url) && user.role !== 'admin') {
      throw new HttpError(403, 'forbidden', 'Only an administrator can do this');
    }
  });
}
