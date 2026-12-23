import type { DatabaseConnection } from '@smi/db';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { registerGuard } from './auth/guard.ts';
import { InvitationRepository } from './repositories/invitations.ts';
import { PasswordResetRepository } from './repositories/password-resets.ts';
import { SessionRepository } from './repositories/sessions.ts';
import { SettingsRepository } from './repositories/settings.ts';
import { UserRepository } from './repositories/users.ts';
import { registerAccountRoutes } from './routes/account.ts';
import { registerAccountsRoutes } from './routes/accounts.ts';
import { registerHealthRoute } from './routes/health.ts';
import { registerInvitationRoutes } from './routes/invitations.ts';
import { registerPasswordResetRoutes } from './routes/password-resets.ts';
import { registerSessionRoutes } from './routes/session.ts';
import { registerSettingsRoutes } from './routes/settings.ts';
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
  const passwordResets = new PasswordResetRepository(database.db);
  const settings = new SettingsRepository(database.db);

  registerGuard(app, sessions);
  registerHealthRoute(app, database);
  registerSessionRoutes(app, users, sessions, invitations, settings);
  registerAccountRoutes(app, users, sessions);
  registerPasswordResetRoutes(app, passwordResets, sessions);
  registerInvitationRoutes(app, invitations);
  registerAccountsRoutes(app, users, passwordResets);
  registerSettingsRoutes(app, settings);
  if (webFolder !== undefined) registerWeb(app, webFolder);
  return app;
}
