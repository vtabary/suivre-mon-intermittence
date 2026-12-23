import { z } from 'zod';

/** Response of `GET /api/health`: 200 when everything works, 503 otherwise. */
export const healthSchema = z.object({
  status: z.enum(['ok', 'error']),
  database: z.enum(['ok', 'error']),
});

export type Health = z.infer<typeof healthSchema>;
