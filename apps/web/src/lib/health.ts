import { healthSchema, type Health } from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';

const timeout = 10_000;

/** Reads the server state. A 503 is a valid answer: it describes what is broken. */
async function fetchHealth(signal: AbortSignal): Promise<Health> {
  const response = await fetch('/api/health', {
    signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)]),
  });
  return healthSchema.parse(await response.json());
}

export const healthQuery = queryOptions({
  queryKey: ['health'],
  queryFn: ({ signal }) => fetchHealth(signal),
  refetchInterval: 15_000,
});
