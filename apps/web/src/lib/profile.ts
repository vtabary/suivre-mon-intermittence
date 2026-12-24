import { profileSchema, type Profile } from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { sendAndRead } from '@/lib/api';

export const profileQuery = queryOptions({
  queryKey: ['profile'],
  queryFn: ({ signal }) => sendAndRead(profileSchema, '/api/profile', { signal }),
});

export const updateProfile = (body: Profile) =>
  sendAndRead(profileSchema, '/api/profile', { method: 'PUT', body });
