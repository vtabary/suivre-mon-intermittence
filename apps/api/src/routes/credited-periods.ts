import { creditedPeriodRequestSchema, type CreditedPeriod } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { requireAuthentication } from '../auth/guard.ts';
import { HttpError, parseBody } from '../http.ts';
import type { CreditedPeriodRepository } from '../repositories/credited-periods.ts';

const path = '/api/credited-periods';
const unknownPeriod = () => new HttpError(404, 'NOT_FOUND', 'Unknown period');

/** Registers the absences and the trainings of the person who is signed in. */
export function registerCreditedPeriodRoutes(
  app: FastifyInstance,
  periods: CreditedPeriodRepository,
): void {
  app.get(path, async (request): Promise<CreditedPeriod[]> => {
    const { user } = requireAuthentication(request);
    return periods.list(user.id);
  });

  app.post(path, async (request, reply): Promise<CreditedPeriod> => {
    const { user } = requireAuthentication(request);
    const values = parseBody(creditedPeriodRequestSchema, request.body);
    const created = await periods.create(user.id, values);
    reply.code(201);
    return created;
  });

  app.put<{ Params: { id: string } }>(`${path}/:id`, async (request): Promise<CreditedPeriod> => {
    const { user } = requireAuthentication(request);
    const values = parseBody(creditedPeriodRequestSchema, request.body);
    const updated = await periods.update(user.id, request.params.id, values);
    if (!updated) throw unknownPeriod();
    return updated;
  });

  app.delete<{ Params: { id: string } }>(`${path}/:id`, async (request, reply) => {
    const { user } = requireAuthentication(request);
    if (!(await periods.delete(user.id, request.params.id))) throw unknownPeriod();
    return reply.code(204).send();
  });
}
