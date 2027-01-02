import helmet from '@fastify/helmet';
import type { FastifyInstance } from 'fastify';
import { turnstileOrigin } from './auth/turnstile.ts';

/** In seconds. Someone who gives up HTTPS is locked out for this long, renewed by each visit. */
const hstsLifetime = 30 * 24 * 60 * 60;

interface SecurityOptions {
  hsts: boolean;
  /** Allows the script and the frame of Cloudflare. */
  hasTurnstile: boolean;
  /** Address to which the pages can send the visits. No script comes from it. */
  matomoEndpoint: string | undefined;
}

/** Tells browsers what the pages may load, and who may display them. */
export function registerSecurityHeaders(
  app: FastifyInstance,
  { hsts, hasTurnstile, matomoEndpoint }: SecurityOptions,
): void {
  app.register(helmet, {
    contentSecurityPolicy: {
      // The default rules would send people to HTTPS, which a local network does not have.
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        ...(hasTurnstile && {
          scriptSrc: ["'self'", turnstileOrigin],
          frameSrc: [turnstileOrigin],
        }),
        ...(matomoEndpoint !== undefined && { connectSrc: ["'self'", matomoEndpoint] }),
        // Base UI adds a few style elements to the page. Scripts have no such exception.
        styleSrc: ["'self'", "'unsafe-inline'"],
        objectSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    frameguard: { action: 'deny' },
    // Keeps the secret links from other websites. Without any referrer, browsers can also hide the
    // origin of a request, which the guard needs.
    referrerPolicy: { policy: 'same-origin' },
    // Sent below, according to each request.
    strictTransportSecurity: false,
  });

  if (!hsts) return;
  app.addHook('onRequest', (request, reply, done) => {
    // Never covers the subdomains, which can host something else.
    if (request.protocol === 'https') {
      reply.header('strict-transport-security', `max-age=${String(hstsLifetime)}`);
    }
    done();
  });
}
