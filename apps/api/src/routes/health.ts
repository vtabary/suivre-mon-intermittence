import type { DatabaseConnection } from '@smi/db';
import type { Health } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';

export function registerHealthRoute(app: FastifyInstance, database: DatabaseConnection): void {
  app.get('/api/health', { config: { public: true } }, async (request, reply): Promise<Health> => {
    try {
      await database.ping();
      return { status: 'ok', database: 'ok' };
    } catch (error) {
      request.log.error(error, 'Database health check failed');
      reply.code(503);
      return { status: 'error', database: 'error' };
    }
  });
}
