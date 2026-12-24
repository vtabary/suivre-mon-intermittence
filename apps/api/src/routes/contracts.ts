import { contractRequestSchema, type Contract } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { requireAuthentication } from '../auth/guard.ts';
import { HttpError, parseBody } from '../http.ts';
import type { ContractRepository } from '../repositories/contracts.ts';

const unknownContract = () => new HttpError(404, 'NOT_FOUND', 'Unknown contract');

/** Registers the contracts of the person who is signed in. */
export function registerContractRoutes(app: FastifyInstance, contracts: ContractRepository): void {
  app.get('/api/contracts', (request): Contract[] => {
    const { user } = requireAuthentication(request);
    return contracts.list(user.id);
  });

  app.post('/api/contracts', (request, reply): Contract => {
    const { user } = requireAuthentication(request);
    const created = contracts.create(user.id, parseBody(contractRequestSchema, request.body));
    reply.code(201);
    return created;
  });

  app.put<{ Params: { id: string } }>('/api/contracts/:id', (request): Contract => {
    const { user } = requireAuthentication(request);
    const values = parseBody(contractRequestSchema, request.body);
    const updated = contracts.update(user.id, request.params.id, values);
    if (!updated) throw unknownContract();
    return updated;
  });

  app.delete<{ Params: { id: string } }>('/api/contracts/:id', (request, reply) => {
    const { user } = requireAuthentication(request);
    if (!contracts.delete(user.id, request.params.id)) throw unknownContract();
    return reply.code(204).send();
  });
}
