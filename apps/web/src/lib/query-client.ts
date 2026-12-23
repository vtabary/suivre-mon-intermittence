import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api';
import { setSession } from '@/lib/session';

export function createQueryClient(): QueryClient {
  // Any refusal for lack of a session brings back the sign-in form.
  const onError = (error: unknown) => {
    if (error instanceof ApiError && error.code === 'unauthenticated') {
      setSession(client, { status: 'signed-out' });
    }
  };
  const client = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        // The server can be on the local network: it may answer without internet access.
        networkMode: 'always',
        // Asking again does not change an answer that the server explains.
        retry: (failures, error) => failures < 1 && !(error instanceof ApiError),
      },
      mutations: { networkMode: 'always' },
    },
  });
  return client;
}
