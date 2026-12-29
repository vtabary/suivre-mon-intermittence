import {
  contractImportSchema,
  contractRequestSchema,
  paymentRequestSchema,
  type Contract,
} from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { requireAuthentication } from '../auth/guard.ts';
import { HttpError, parseBody } from '../http.ts';
import type { ContractRepository } from '../repositories/contracts.ts';
import { latestToday } from '../today.ts';

/** Holds the largest import that the schema accepts, unlike the default limit. */
const importBodyLimit = 5 * 1024 * 1024;

const unknownContract = () => new HttpError(404, 'NOT_FOUND', 'Unknown contract');

/** Registers the contracts of the person who is signed in. */
export function registerContractRoutes(app: FastifyInstance, contracts: ContractRepository): void {
  app.get('/api/contracts', async (request): Promise<Contract[]> => {
    const { user } = requireAuthentication(request);
    return contracts.list(user.id);
  });

  app.post('/api/contracts', async (request, reply): Promise<Contract> => {
    const { user } = requireAuthentication(request);
    const created = await contracts.create(user.id, parseBody(contractRequestSchema, request.body));
    reply.code(201);
    return created;
  });

  app.post('/api/contracts/import', { bodyLimit: importBodyLimit }, async (request, reply) => {
    const { user } = requireAuthentication(request);
    const body = parseBody(contractImportSchema, request.body);
    const latest = latestToday();
    const isPaidLater = body.contracts.some(({ entries }) =>
      entries.some(({ paidOn }) => paidOn !== null && paidOn > latest),
    );
    if (isPaidLater) throw new HttpError(400, 'INVALID_REQUEST', 'Invalid request: paidOn');
    await contracts.import(user.id, body);
    return reply.code(204).send();
  });

  app.put<{ Params: { id: string } }>('/api/contracts/:id', async (request): Promise<Contract> => {
    const { user } = requireAuthentication(request);
    const values = parseBody(contractRequestSchema, request.body);
    const updated = await contracts.update(user.id, request.params.id, values);
    if (!updated) throw unknownContract();
    return updated;
  });

  app.delete<{ Params: { id: string } }>('/api/contracts/:id', async (request, reply) => {
    const { user } = requireAuthentication(request);
    if (!(await contracts.delete(user.id, request.params.id))) throw unknownContract();
    return reply.code(204).send();
  });

  app.put('/api/payments', async (request, reply) => {
    const { user } = requireAuthentication(request);
    const payment = parseBody(paymentRequestSchema, request.body);
    if (payment.paidOn !== null && payment.paidOn > latestToday()) {
      throw new HttpError(400, 'INVALID_REQUEST', 'Invalid request: paidOn');
    }
    await contracts.setPayment(user.id, payment);
    return reply.code(204).send();
  });
}
