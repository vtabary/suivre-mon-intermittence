import type { DatabaseConnection } from '@smi/db';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { registerHealthRoute } from './routes/health.ts';
import { registerWeb } from './web.ts';

export interface AppOptions {
  database: DatabaseConnection;
  /** Folder of the built interface. Without it, only the API is served. */
  webFolder?: string | undefined;
  logger?: FastifyServerOptions['logger'];
}

/** Builds the server without listening, so tests can send requests to it directly. */
export function buildApp({ database, webFolder, logger = false }: AppOptions): FastifyInstance {
  const app = Fastify({ logger });
  registerHealthRoute(app, database);
  if (webFolder !== undefined) registerWeb(app, webFolder);
  return app;
}
