import { z } from 'zod';

/** Calendar date without time or time zone, formatted as YYYY-MM-DD. */
export const civilDateSchema = z.iso.date();

export type CivilDate = z.infer<typeof civilDateSchema>;
