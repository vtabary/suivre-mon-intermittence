import type { DatabaseConnection } from '@smi/db';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { registerGuard } from './auth/guard.ts';
import { InvitationRepository } from './repositories/invitations.ts';
import { SessionRepository } from './repositories/sessions.ts';
import { UserRepository } from './repositories/users.ts';
import { registerAccountRoutes } from './routes/account.ts';
import { registerHealthRoute } from './routes/health.ts';
import { registerInvitationRoutes } from './routes/invitations.ts';
import { registerSessionRoutes } from './routes/session.ts';
import { registerWeb } from './web.ts';

export interface AppOptions {
  database: DatabaseConnection;
  /** Folder of the built interface. Without it, only the API is served. */
  webFolder?: string | undefined;
  /** Addresses of the reverse proxies whose `X-Forwarded-*` headers can be believed. */
  trustedProxies?: string[] | undefined;
  logger?: FastifyServerOptions['logger'];
}

/** Builds the server without listening, so tests can send requests to it directly. */
export function buildApp({
  database,
  webFolder,
  trustedProxies = [],
  logger = false,
}: AppOptions): FastifyInstance {
  const app = Fastify({ logger, trustProxy: trustedProxies.length > 0 && trustedProxies });
  const users = new UserRepository(database.db);
  const sessions = new SessionRepository(database.db);
  const invitations = new InvitationRepository(database.db);

  registerGuard(app, sessions);
  registerHealthRoute(app, database);
  registerSessionRoutes(app, users, sessions, invitations);
  registerAccountRoutes(app, users, sessions);
  registerInvitationRoutes(app, invitations);
  if (webFolder !== undefined) registerWeb(app, webFolder);
  return app;
}
