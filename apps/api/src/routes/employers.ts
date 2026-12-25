import { employerRequestSchema, type Employer } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { requireAuthentication } from '../auth/guard.ts';
import { HttpError, parseBody } from '../http.ts';
import type { EmployerRepository } from '../repositories/employers.ts';

const unknownEmployer = () => new HttpError(404, 'NOT_FOUND', 'Unknown employer');

/** Registers the employers of the person who is signed in. */
export function registerEmployerRoutes(app: FastifyInstance, employers: EmployerRepository): void {
  app.get('/api/employers', async (request): Promise<Employer[]> => {
    const { user } = requireAuthentication(request);
    return employers.list(user.id);
  });

  app.post('/api/employers', async (request, reply): Promise<Employer> => {
    const { user } = requireAuthentication(request);
    const created = await employers.create(user.id, parseBody(employerRequestSchema, request.body));
    reply.code(201);
    return created;
  });

  app.put<{ Params: { id: string } }>('/api/employers/:id', async (request): Promise<Employer> => {
    const { user } = requireAuthentication(request);
    const values = parseBody(employerRequestSchema, request.body);
    const updated = await employers.update(user.id, request.params.id, values);
    if (!updated) throw unknownEmployer();
    return updated;
  });

  app.delete<{ Params: { id: string } }>('/api/employers/:id', async (request, reply) => {
    const { user } = requireAuthentication(request);
    if (!(await employers.delete(user.id, request.params.id))) throw unknownEmployer();
    return reply.code(204).send();
  });
}
