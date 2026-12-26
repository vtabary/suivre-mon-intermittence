import { entitlementRequestSchema, type Entitlement } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { requireAuthentication } from '../auth/guard.ts';
import { HttpError, parseBody } from '../http.ts';
import type { EntitlementRepository } from '../repositories/entitlements.ts';

const path = '/api/entitlements';
const unknownEntitlement = () => new HttpError(404, 'NOT_FOUND', 'Unknown entitlement');

/** Registers the rights opened by the person who is signed in. */
export function registerEntitlementRoutes(
  app: FastifyInstance,
  entitlements: EntitlementRepository,
): void {
  app.get(path, async (request): Promise<Entitlement[]> => {
    const { user } = requireAuthentication(request);
    return entitlements.list(user.id);
  });

  app.post(path, async (request, reply): Promise<Entitlement> => {
    const { user } = requireAuthentication(request);
    const values = parseBody(entitlementRequestSchema, request.body);
    const created = await entitlements.create(user.id, values);
    reply.code(201);
    return created;
  });

  app.put<{ Params: { id: string } }>(`${path}/:id`, async (request): Promise<Entitlement> => {
    const { user } = requireAuthentication(request);
    const values = parseBody(entitlementRequestSchema, request.body);
    const updated = await entitlements.update(user.id, request.params.id, values);
    if (!updated) throw unknownEntitlement();
    return updated;
  });

  app.delete<{ Params: { id: string } }>(`${path}/:id`, async (request, reply) => {
    const { user } = requireAuthentication(request);
    if (!(await entitlements.delete(user.id, request.params.id))) throw unknownEntitlement();
    return reply.code(204).send();
  });
}
