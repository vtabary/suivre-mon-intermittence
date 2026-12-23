import type { DatabaseConnection } from '@smi/db';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { registerHealthRoute } from './routes/health.ts';

export interface AppOptions {
  database: DatabaseConnection;
  logger?: FastifyServerOptions['logger'];
}

/** Builds the server without listening, so tests can send requests to it directly. */
export function buildApp({ database, logger = false }: AppOptions): FastifyInstance {
  const app = Fastify({ logger });
  registerHealthRoute(app, database);
  return app;
}
