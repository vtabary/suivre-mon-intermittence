import { z } from 'zod';
import { civilDateSchema } from './civil-date.ts';

export const birthDateMin = '1900-01-01';

/** Body of `PUT /api/profile`, and response of `GET /api/profile`. */
export const profileSchema = z.object({
  birthDate: civilDateSchema
    .refine((date) => date >= birthDateMin && date <= new Date().toISOString().slice(0, 10))
    .nullable(),
  /** Annexe of most of the contracts. */
  usualAnnexe: z.literal([8, 10]).nullable(),
  /** Belongs to the local health insurance scheme, which has a contribution of its own. */
  alsaceMoselle: z.boolean(),
  /** Depends on the taxable income. The rates themselves change over time. */
  csgRate: z.enum(['standard', 'reduced', 'exempt']),
});
export type Profile = z.infer<typeof profileSchema>;
