import { importedContractSchema, type Annexe, type Contract, type Employer } from '@smi/schemas';
import {
  describeProblem,
  emptyTerms,
  extentOf,
  hoursOf,
  toCountedEntries,
  toRequestEntry,
  type EntryDraft,
  type Terms,
} from '@/lib/contract-draft';
import { formatHours } from '@/lib/progress';
import { plural } from '@/lib/payments';
import { simplify } from '@/lib/text';

/** Contract typed in the assistant: the same terms apply to all its days. */
export interface QuickContract {
  /** Name of the employer, known or not. */
  employer: string;
  annexe: Annexe;
  terms: Terms;
  days: string[];
}

export const newQuickContract = (annexe: Annexe): QuickContract => ({
  employer: '',
  annexe,
  terms: emptyTerms,
  days: [],
});

export const toggle = (days: string[], day: string) =>
  days.includes(day) ? days.filter((one) => one !== day) : [...days, day].sort();

export const entriesOf = ({ days, terms }: QuickContract): EntryDraft[] =>
  days.map((date) => ({ ...terms, key: date, date, isApart: false }));

/** Finds an employer from its name, whatever the case and the accents. */
export const findEmployer = (employers: Employer[], name: string) =>
  employers.find((one) => simplify(one.name.trim()) === simplify(name.trim()));

/** Reads the contract. An employer that is not known yet is created with it. */
export function readQuickContract(contract: QuickContract, employers: Employer[]) {
  const { annexe, employer } = contract;
  const entries = entriesOf(contract);
  const known = findEmployer(employers, employer);
  const [startDate, endDate] = extentOf(entries);
  const request = importedContractSchema.safeParse({
    employer: known ? { id: known.id } : { name: employer },
    label: '',
    annexe,
    status: 'signed',
    startDate,
    endDate,
    paidOn: null,
    entries: entries.map((entry) => toRequestEntry(annexe, entry)),
  });
  if (request.success) return { request: request.data, problem: undefined };
  // Without any day, the bounds are wrong too.
  if (entries.length === 0) {
    return { request: undefined, problem: describeProblem(['entries'], entries) };
  }
  const path = request.error.issues[0]?.path ?? [];
  return {
    request: undefined,
    problem:
      path[0] === 'employer' ? 'Indiquez le nom de l’employeur.' : describeProblem(path, entries),
  };
}

/** Contract as it would be saved, to count it before. Undefined while it has no hours. */
export function toCountedContract(
  contract: QuickContract,
  employers: Employer[],
): Contract | undefined {
  const { annexe, employer } = contract;
  const entries = toCountedEntries(annexe, entriesOf(contract));
  const [startDate, endDate] = extentOf(entries);
  if (hoursOf(entries) === 0) return undefined;
  return {
    id: 'draft',
    employerId: findEmployer(employers, employer)?.id ?? 'draft',
    label: '',
    annexe,
    status: 'signed',
    startDate,
    endDate,
    createdAt: '',
    paidOn: null,
    entries,
  };
}

/** Sums up the days that are chosen, or tells what is missing. */
export function describeDays(contract: QuickContract): string {
  const { annexe, days } = contract;
  if (days.length === 0) return 'Choisissez au moins un jour';
  const count = plural(days.length, 'jour', 'jours');
  const hours = hoursOf(toCountedEntries(annexe, entriesOf(contract)));
  return hours === 0 ? `${count}, heures à préciser` : `${count}, ${formatHours(hours)}`;
}
