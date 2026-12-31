import type { CaptchaDemand } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import type { Captcha } from '../auth/captcha.ts';

/** Registers the route that gives visitors what to do before sending a form. */
export function registerCaptchaRoutes(app: FastifyInstance, captcha: Captcha): void {
  app.get('/api/captcha', { config: { public: true } }, (): CaptchaDemand =>
    captcha.createDemand(),
  );
}
