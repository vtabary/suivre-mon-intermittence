import { profileSchema, type Profile } from '@smi/schemas';
import type { FastifyInstance } from 'fastify';
import { requireAuthentication } from '../auth/guard.ts';
import { parseBody } from '../http.ts';
import type { ProfileRepository } from '../repositories/profiles.ts';

/** Registers the profile of the person who is signed in. */
export function registerProfileRoutes(app: FastifyInstance, profiles: ProfileRepository): void {
  app.get('/api/profile', async (request): Promise<Profile> => {
    const { user } = requireAuthentication(request);
    return profiles.read(user.id);
  });

  app.put('/api/profile', async (request): Promise<Profile> => {
    const { user } = requireAuthentication(request);
    await profiles.update(user.id, parseBody(profileSchema, request.body));
    return profiles.read(user.id);
  });
}
