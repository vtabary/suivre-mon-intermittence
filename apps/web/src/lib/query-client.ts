import { QueryClient } from '@tanstack/react-query';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // The server can be on the local network: it may answer without internet access.
        networkMode: 'always',
        retry: 1,
      },
    },
  });
}
