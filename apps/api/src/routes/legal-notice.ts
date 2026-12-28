import { legalNoticeSchema, type LegalNotice } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { parseBody } from '../http.ts';
import type { LegalNoticeRepository } from '../repositories/legal-notice.ts';

/** Registers the legal notice, which visitors must be able to read before they sign up. */
export function registerLegalNoticeRoutes(
  app: FastifyInstance,
  legalNotice: LegalNoticeRepository,
): void {
  app.get('/api/legal-notice', { config: { public: true } }, (): Promise<LegalNotice> =>
    legalNotice.read(),
  );

  app.put('/api/admin/legal-notice', async (request): Promise<LegalNotice> => {
    await legalNotice.update(parseBody(legalNoticeSchema, request.body));
    return legalNotice.read();
  });
}
