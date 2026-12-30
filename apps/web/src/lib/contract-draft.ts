import { DAILY_CACHET_HOURS } from '@smi/rules';
import type { Annexe, Contract, ContractRequest, WorkEntry } from '@smi/schemas';
import { formatDecimal, parseDecimal } from '@/lib/number';
import { formatDate } from '@/lib/progress';

/** What is declared for a day, as it is typed. */
export interface Terms {
  basis: WorkEntry['basis'];
  hours: string;
  rehearsal: boolean;
  gross: string;
}

/** Entry of a contract that is being typed. */
export interface EntryDraft extends Terms {
  /** Identifies the entry on the screen, even before it is saved. */
  key: string;
  id?: string;
  /** Empty while it is unknown. */
  date: string;
  /** Keeps its own terms, instead of following those of the other dates. */
  isApart: boolean;
}

/** Bounds of a contract. Empty while they are unknown. */
export interface Bounds {
  startDate: string;
  endDate: string;
}

export const emptyTerms: Terms = { basis: 'day', hours: '', rehearsal: false, gross: '' };

export const termsOf = ({ basis, hours, rehearsal, gross }: Terms): Terms => ({
  basis,
  hours,
  rehearsal,
  gross,
});

export const newEntry = (date: string, terms: Terms, isApart = false): EntryDraft => ({
  ...termsOf(terms),
  key: String(Math.random()),
  date,
  isApart,
});

const readTerms = ({ basis, hours, rehearsal, grossCents }: WorkEntry): Terms => ({
  basis,
  hours: hours === null ? '' : formatDecimal(hours),
  rehearsal,
  gross: grossCents === null ? '' : formatDecimal(grossCents / 100),
});

/** Reads the entries of a contract. The most common terms are those of all the dates. */
export function readEntries(entries: WorkEntry[]): { terms: Terms; entries: EntryDraft[] } {
  const groups = Map.groupBy(entries, (entry) => JSON.stringify(readTerms(entry)));
  const common = [...groups.values()].sort((a, b) => b.length - a.length)[0] ?? [];
  return {
    terms: common[0] ? readTerms(common[0]) : emptyTerms,
    entries: entries.map((entry) => ({
      ...readTerms(entry),
      key: entry.id,
      id: entry.id,
      date: entry.date,
      isApart: !common.includes(entry),
    })),
  };
}

export const changeTerms = (entries: EntryDraft[], terms: Terms) =>
  entries.map((entry) => (entry.isApart ? entry : { ...entry, ...terms }));

/**
 * Adds a day, or removes all its entries. A day that comes back finds its saved entries again, and
 * their payment with them.
 */
export function toggleDay(
  entries: EntryDraft[],
  day: string,
  terms: Terms,
  saved: EntryDraft[],
): EntryDraft[] {
  if (entries.some(({ date }) => date === day)) return entries.filter(({ date }) => date !== day);
  const back = saved.filter(
    ({ date, key }) => date === day && !entries.some((one) => one.key === key),
  );
  const added = back.length > 0 ? changeTerms(back, terms) : [newEntry(day, terms)];
  return [...entries, ...added].sort((a, b) => a.date.localeCompare(b.date));
}

/** First and last days that are entered, if any. */
export function extentOf(entries: Pick<EntryDraft, 'date'>[]): [string, string] {
  const dates = entries.flatMap(({ date }) => (date === '' ? [] : [date])).sort();
  return [dates[0] ?? '', dates.at(-1) ?? ''];
}

/** The bounds follow the first and last days, unless the contract lasts longer than them. */
export function followDays(
  { startDate, endDate }: Bounds,
  before: EntryDraft[],
  after: EntryDraft[],
): Bounds {
  const [oldFirst, oldLast] = extentOf(before);
  const [first, last] = extentOf(after);
  return {
    startDate:
      startDate === '' || startDate === oldFirst || (first !== '' && first < startDate)
        ? first
        : startDate,
    endDate: endDate === '' || endDate === oldLast || last > endDate ? last : endDate,
  };
}

/** Only annexe 10 knows the cachets paid by the day. */
export const basisOf = (annexe: Annexe, { basis }: Pick<Terms, 'basis'>) =>
  annexe === '10' ? basis : 'hours';

/** What is not a number is left as such, for the check of the request to refuse it. */
export function toRequestEntry(
  annexe: Annexe,
  entry: EntryDraft,
): ContractRequest['entries'][number] {
  const basis = basisOf(annexe, entry);
  return {
    ...(entry.id !== undefined && { id: entry.id }),
    date: entry.date,
    basis,
    hours: basis === 'day' ? null : parseDecimal(entry.hours),
    rehearsal: annexe === '10' && entry.rehearsal,
    grossCents: entry.gross.trim() === '' ? null : Math.round(parseDecimal(entry.gross) * 100),
  };
}

/** What can already be counted: a number that is still being typed is unknown. */
export const toCountedEntries = (annexe: Annexe, entries: EntryDraft[]): WorkEntry[] =>
  entries
    .filter(({ date }) => date !== '')
    .map((entry) => {
      const { hours, grossCents, ...rest } = toRequestEntry(annexe, entry);
      return {
        ...rest,
        id: entry.key,
        hours: hours !== null && Number.isNaN(hours) ? 0 : hours,
        grossCents: grossCents !== null && Number.isNaN(grossCents) ? null : grossCents,
        paidOn: null,
      };
    });

/** Hours of the entries before any cap. */
export const hoursOf = (entries: Contract['entries']) =>
  entries.reduce((total, { hours }) => total + (hours ?? DAILY_CACHET_HOURS), 0);

const problems = new Map<PropertyKey | undefined, string>([
  ['employerId', 'Choisissez un employeur.'],
  ['entries', 'Choisissez au moins un jour travaillé.'],
  ['endDate', 'La fin du contrat doit suivre son début.'],
  ['date', 'La date doit être comprise dans le contrat.'],
  [
    'hours',
    'Le nombre d’heures n’est pas valable. Écrivez par exemple 7,5, sans dépasser 24 heures par jour jusqu’à la fin du contrat.',
  ],
  ['grossCents', 'Le montant brut n’est pas valable. Écrivez par exemple 150,50.'],
]);

/** Explains the first problem of a contract, and names the date when only this one is wrong. */
export function describeProblem(path: PropertyKey[], entries: EntryDraft[]): string {
  const problem = problems.get(path.at(-1)) ?? 'Certaines informations sont incorrectes.';
  const entry = typeof path[1] === 'number' ? entries[path[1]] : undefined;
  return entry?.isApart && entry.date !== '' ? `${formatDate(entry.date)} : ${problem}` : problem;
}
