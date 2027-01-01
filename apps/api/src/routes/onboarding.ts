import { onboardingSchema, type Onboarding, type OnboardingState } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { requireAuthentication } from '../auth/guard.ts';
import { parseBody } from '../http.ts';
import type { OnboardingRepository } from '../repositories/onboarding.ts';

/** Registers the progress of the signed-in person in the assistant of the first use. */
export function registerOnboardingRoutes(
  app: FastifyInstance,
  onboardings: OnboardingRepository,
): void {
  app.get('/api/onboarding', async (request): Promise<OnboardingState> => {
    const { user } = requireAuthentication(request);
    return { onboarding: await onboardings.read(user.id) };
  });

  app.put('/api/onboarding', async (request): Promise<Onboarding> => {
    const { user } = requireAuthentication(request);
    const values = parseBody(onboardingSchema, request.body);
    await onboardings.update(user.id, values);
    return values;
  });
}
