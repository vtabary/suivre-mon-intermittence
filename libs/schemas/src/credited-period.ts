import { z } from 'zod';
import { countDays } from './civil-date.ts';
import { contractDateSchema } from './contract.ts';

/**
 * What counts for the unemployment insurance without being work. A sickness lengthens the
 * reference period when it is between two contracts, and is credited with hours during one.
 */
export const creditedPeriodKindSchema = z.enum([
  'sickness',
  'contractSickness',
  'maternity',
  'adoption',
  'workAccident',
  'longTermIllness',
  'training',
]);
export type CreditedPeriodKind = z.infer<typeof creditedPeriodKindSchema>;

const creditedPeriodFields = z.object({
  kind: creditedPeriodKindSchema,
  /** Both included. */
  startDate: contractDateSchema,
  endDate: contractDateSchema,
  /** Only for a training. The hours of the other periods come from their days. */
  hours: z.number().positive().multipleOf(0.01).nullable(),
});

/** Body of `POST /api/credited-periods` and of `PUT /api/credited-periods/:id`. */
export const creditedPeriodRequestSchema = creditedPeriodFields.superRefine(
  ({ kind, startDate, endDate, hours }, context) => {
    const refuse = (field: string) => {
      context.addIssue({ code: 'custom', path: [field] });
    };
    if (endDate < startDate) {
      refuse('endDate');
    } else if (kind === 'training') {
      if (hours === null || hours > 24 * countDays(startDate, endDate)) refuse('hours');
    } else if (hours !== null) {
      refuse('hours');
    }
  },
);
export type CreditedPeriodRequest = z.infer<typeof creditedPeriodRequestSchema>;

export const creditedPeriodSchema = creditedPeriodFields.extend({ id: z.string() });
export type CreditedPeriod = z.infer<typeof creditedPeriodSchema>;

/** Response of `GET /api/credited-periods`, the latest first. */
export const creditedPeriodsSchema = z.array(creditedPeriodSchema);
