import { z } from 'zod';
import { contractDateSchema } from './contract.ts';

export const dailyAllowanceMaxCents = 100_000;
export const paidLeaveWaitingMaxDays = 30;
/** No rule limits them: this only stops typing errors. */
export const salaryWaitingMaxDays = 1000;
/** The same. */
export const remainingMaxDays = 2000;

const entitlementFields = z.object({
  /** Annexe 8 or 10, or the general scheme of unemployment insurance. */
  annexe: z.enum(['8', '10', 'general']),
  /** End of the contract that opened the rights. Its hours cannot open others. */
  contractEndDate: contractDateSchema,
  /**
   * Last day of the rights: usually a year later, except after the catch-up clause. In the general
   * scheme, the earliest one, deduced from the days left.
   */
  anniversaryDate: contractDateSchema,
  /** Before social contributions, as notified. Null while it is unknown. */
  dailyAllowanceCents: z.int().positive().max(dailyAllowanceMaxCents).nullable(),
  /** Days without allowance because of the paid leave, as notified. Null while they are unknown. */
  paidLeaveWaitingDays: z.int().nonnegative().max(paidLeaveWaitingMaxDays).nullable(),
  /** The same, because of the salaries. */
  salaryWaitingDays: z.int().nonnegative().max(salaryWaitingMaxDays).nullable(),
  /** Days of allowance that are left, in the general scheme only. */
  remainingDays: z.int().nonnegative().max(remainingMaxDays).nullable(),
  /** Day at the end of which these days were left. Null without them. */
  remainingOn: contractDateSchema.nullable(),
});

/** Body of `POST /api/entitlements` and of `PUT /api/entitlements/:id`. */
export const entitlementRequestSchema = entitlementFields
  .refine(({ contractEndDate, anniversaryDate }) => anniversaryDate > contractEndDate, {
    path: ['anniversaryDate'],
  })
  .refine(({ annexe, remainingDays }) => (annexe === 'general') === (remainingDays !== null), {
    path: ['remainingDays'],
  })
  .refine(({ annexe, remainingOn }) => (annexe === 'general') === (remainingOn !== null), {
    path: ['remainingOn'],
  })
  .refine(({ contractEndDate, remainingOn }) => !remainingOn || remainingOn >= contractEndDate, {
    path: ['remainingOn'],
  })
  .refine(
    ({ annexe, paidLeaveWaitingDays, salaryWaitingDays }) =>
      annexe !== 'general' || (paidLeaveWaitingDays === null && salaryWaitingDays === null),
    { path: ['paidLeaveWaitingDays'] },
  );
export type EntitlementRequest = z.infer<typeof entitlementRequestSchema>;

/** Rights opened in annexe 8 or 10, or in the general scheme, as notified by France Travail. */
export const entitlementSchema = entitlementFields.extend({ id: z.string() });
export type Entitlement = z.infer<typeof entitlementSchema>;

/** Response of `GET /api/entitlements`, the latest first. */
export const entitlementsSchema = z.array(entitlementSchema);
