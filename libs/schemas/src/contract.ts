import { z } from 'zod';
import { civilDateSchema, countDays } from './civil-date.ts';
import { employerRequestSchema } from './employer.ts';

/** Bounds that reveal a mistyped year. */
export const contractDateMin = '2000-01-01';
export const contractDateMax = '2099-12-31';
export const contractMaxEntries = 366;
export const contractLabelMaxLength = 100;
export const paymentMaxEntries = 5000;
export const importMaxContracts = 1000;
export const importMaxEntries = 5000;

export const contractDateSchema = civilDateSchema.refine(
  (date) => date >= contractDateMin && date <= contractDateMax,
);

/** Rules of the unemployment insurance that apply to the work. */
export const annexeSchema = z.enum(['8', '10', 'teaching', 'general']);
export type Annexe = z.infer<typeof annexeSchema>;

/** Whether the contract is signed. That it is finished comes from its end date. */
export const contractStatusSchema = z.enum(['pending', 'signed']);
export type ContractStatus = z.infer<typeof contractStatusSchema>;

const workEntryFields = z.object({
  /** First day, when the entry covers several of them. */
  date: contractDateSchema,
  /** A cachet is paid by the day, only in annexe 10, or declared with its number of hours. */
  basis: z.enum(['day', 'hours']),
  /** Null for a cachet paid by the day, which is credited with a flat 12 hours. */
  hours: z.number().positive().multipleOf(0.01).nullable(),
  rehearsal: z.boolean(),
  /** Before the flat-rate deduction for professional expenses. Null while it is unknown. */
  grossCents: z.int().nonnegative().max(100_000_000).nullable(),
});

const contractFields = z.object({
  employerId: z.string().min(1),
  /** Helps to recognize the contract, such as the title of a show. Empty when there is none. */
  label: z.string().trim().max(contractLabelMaxLength),
  annexe: annexeSchema,
  status: contractStatusSchema,
  startDate: contractDateSchema,
  endDate: contractDateSchema,
});

interface CheckedContract {
  annexe: Annexe;
  startDate: string;
  endDate: string;
  entries: (Pick<z.infer<typeof workEntryFields>, 'date' | 'basis' | 'hours'> & {
    id?: string | undefined;
  })[];
}

/** Checks what depends on several values of a contract. */
function checkContract(
  { annexe, startDate, endDate, entries }: CheckedContract,
  context: z.core.$RefinementCtx,
): void {
  const refuse = (...path: (string | number)[]) => {
    context.addIssue({ code: 'custom', path });
  };
  if (endDate < startDate) {
    refuse('endDate');
    return;
  }
  const ids = new Set<string>();
  for (const [index, { id, date, basis, hours }] of entries.entries()) {
    if (id !== undefined) {
      if (ids.has(id)) refuse('entries', index, 'id');
      ids.add(id);
    }
    const isInside = date >= startDate && date <= endDate;
    if (!isInside) refuse('entries', index, 'date');
    // The hours can cover all the days that are left.
    const maxHours = isInside ? 24 * countDays(date, endDate) : Infinity;
    if (basis === 'day') {
      if (annexe !== '10') refuse('entries', index, 'basis');
      if (hours !== null) refuse('entries', index, 'hours');
    } else if (hours === null || hours > maxHours) {
      refuse('entries', index, 'hours');
    }
  }
}

/** Body of `POST /api/contracts` and of `PUT /api/contracts/:id`. */
export const contractRequestSchema = contractFields
  .extend({
    entries: z
      .array(
        workEntryFields.extend({
          /** Entry of the contract to keep. Without it, the entry is a new one. */
          id: z.string().optional(),
        }),
      )
      .min(1)
      .max(contractMaxEntries),
  })
  .superRefine(checkContract);
export type ContractRequest = z.infer<typeof contractRequestSchema>;

/** Contract read from a table. */
export const importedContractSchema = contractFields
  .omit({ employerId: true })
  .extend({
    /** An employer of the account, or the name of one to create. */
    employer: z.union([
      z.strictObject({ id: z.string().min(1) }),
      z.strictObject({ name: employerRequestSchema.shape.name }),
    ]),
    entries: z
      .array(workEntryFields.extend({ paidOn: contractDateSchema.nullable() }))
      .min(1)
      .max(contractMaxEntries),
  })
  .superRefine(checkContract);
export type ImportedContract = z.infer<typeof importedContractSchema>;

/** Body of `POST /api/contracts/import`. */
export const contractImportSchema = z.object({
  contracts: z
    .array(importedContractSchema)
    .min(1)
    .max(importMaxContracts)
    .refine(
      (contracts) =>
        contracts.reduce((total, { entries }) => total + entries.length, 0) <= importMaxEntries,
    ),
});
export type ContractImport = z.infer<typeof contractImportSchema>;

export const workEntrySchema = workEntryFields.extend({
  id: z.string(),
  /** Day of the payment, which can come before the work. Null while it is not paid. */
  paidOn: civilDateSchema.nullable(),
});
export type WorkEntry = z.infer<typeof workEntrySchema>;

/** Body of `PUT /api/payments`: gives several entries the same day of payment. */
export const paymentRequestSchema = z.object({
  entryIds: z.array(z.string().min(1)).min(1).max(paymentMaxEntries),
  /** Null when the entries are not paid after all. */
  paidOn: contractDateSchema.nullable(),
});
export type PaymentRequest = z.infer<typeof paymentRequestSchema>;

export const contractSchema = contractFields.extend({
  id: z.string(),
  createdAt: z.iso.datetime(),
  /** By date. */
  entries: z.array(workEntrySchema),
});
export type Contract = z.infer<typeof contractSchema>;

/** Response of `GET /api/contracts`, the latest dates first. */
export const contractsSchema = z.array(contractSchema);
