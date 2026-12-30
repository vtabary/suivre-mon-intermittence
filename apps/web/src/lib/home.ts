import type { Contract, Employer, WorkEntry } from '@smi/schemas';
import { monthOf } from '@/lib/calendar';
import { nameMonth, nameShortMonth } from '@/lib/date';
import { formatCents } from '@/lib/number';
import { filterEntries, listEntries, listLate, plural, sumUp } from '@/lib/payments';

/** Contract with the dates that it still has, the current day included. */
export interface UpcomingWork {
  contract: Contract;
  entries: WorkEntry[];
  first: string;
  last: string;
}

/** The next contracts to work on, the soonest first. */
export function listUpcoming(contracts: Contract[], today: string, max: number): UpcomingWork[] {
  return contracts
    .flatMap((contract) => {
      const entries = contract.entries.filter(({ date }) => date >= today);
      const dates = entries.map(({ date }) => date).sort();
      const [first] = dates;
      const last = dates.at(-1);
      return first !== undefined && last !== undefined ? [{ contract, entries, first, last }] : [];
    })
    .sort((a, b) => a.first.localeCompare(b.first))
    .slice(0, max);
}

/** Days then months of a period, on two lines: "29–31" and "décembre", or "30–2" and "déc.–janv.". */
export function shortenPeriod(first: string, last: string) {
  const dayOf = (date: string) => String(Number(date.slice(8)));
  const [firstMonth, lastMonth] = [monthOf(first), monthOf(last)];
  return {
    days: first === last ? dayOf(first) : `${dayOf(first)}–${dayOf(last)}`,
    months:
      firstMonth === lastMonth
        ? nameMonth(firstMonth)
        : `${nameShortMonth(firstMonth)}–${nameShortMonth(lastMonth)}`,
  };
}

/** Says what employers still have to pay for past contracts. Undefined when nothing is late. */
export function describeLate(contracts: Contract[], employers: Employer[], today: string) {
  const entries = listEntries(contracts, today);
  const { count, grossCents, unknownCount } = sumUp(filterEntries(entries, { state: 'late' }));
  if (count === 0) return undefined;
  const isUnknown = unknownCount === count;
  return {
    title: isUnknown
      ? plural(count, 'date à payer', 'dates à payer')
      : `${formatCents(grossCents)} brut à réclamer`,
    detail: [
      plural(count, 'date passée', 'dates passées'),
      plural(listLate(entries, employers).length, 'employeur', 'employeurs'),
      unknownCount > 0 && `${plural(unknownCount, 'brut', 'bruts')} à compléter`,
    ]
      .filter((part) => part !== false)
      .join(', '),
  };
}
