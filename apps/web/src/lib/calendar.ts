import {
  civilDateSchema,
  contractDateMax,
  contractDateMin,
  countDays,
  type Contract,
  type CreditedPeriod,
} from '@smi/schemas';
import { newContractPath } from '@/lib/contracts';
import { creditedPeriodsPath } from '@/lib/credited-periods';
import type { ContractEntry } from '@/lib/payments';

export const calendarPath = '/calendrier';

/** Names of the parameters in the addresses. */
export const calendarParams = { month: 'mois', year: 'annee' };
/** In the address of a contract: month of the calendar to go back to, and day of a new contract. */
const contractParams = { month: 'calendrier', date: 'date' };

/** Month of a civil date, formatted as YYYY-MM. */
export const monthOf = (date: string) => date.slice(0, 7);
export const yearOf = (date: string) => date.slice(0, 4);

const isAllowed = (date: string) => date >= contractDateMin && date <= contractDateMax;

const readDate = (text: string) => {
  const { data } = civilDateSchema.safeParse(text);
  return data !== undefined && isAllowed(data) ? data : undefined;
};

/** Reads the month of an address. Returns undefined when a contract cannot have such a date. */
export const readMonth = (text: string | null) =>
  readDate(`${text ?? ''}-01`) === undefined ? undefined : (text ?? undefined);

export const readYear = (text: string | null) =>
  readDate(`${text ?? ''}-01-01`) === undefined ? undefined : (text ?? undefined);

/** Moves by a number of months. Returns undefined beyond the dates that a contract can have. */
export function addMonths(month: string, count: number): string | undefined {
  const date = new Date(`${month}-01`);
  date.setUTCMonth(date.getUTCMonth() + count);
  return readMonth(monthOf(date.toISOString()));
}

export const addYears = (year: string, count: number) => readYear(String(Number(year) + count));

export const listMonths = (year: string) =>
  Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`);

/** Weeks of a month, from Monday to Sunday. The days of the other months are left undefined. */
export function listWeeks(month: string): (string | undefined)[][] {
  const first = new Date(`${month}-01`);
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
  const dayCount = countDays(`${month}-01`, last.toISOString().slice(0, 10));
  // Sunday is the day 0.
  const offset = (first.getUTCDay() + 6) % 7;
  return Array.from({ length: Math.ceil((offset + dayCount) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const day = week * 7 + weekday - offset + 1;
      return day < 1 || day > dayCount ? undefined : `${month}-${String(day).padStart(2, '0')}`;
    }),
  );
}

/** Addresses of the calendar. */
export const monthAddress = (month: string) => ({
  pathname: calendarPath,
  search: `?${calendarParams.month}=${month}`,
});
export const yearAddress = (year: string) => ({
  pathname: calendarPath,
  search: `?${calendarParams.year}=${year}`,
});

/** Address of a new contract on a day, which then goes back to the calendar. */
export const newContractAddress = (date: string) => ({
  pathname: newContractPath,
  search: `?${contractParams.date}=${date}&${contractParams.month}=${monthOf(date)}`,
});

/** Part of the address of a contract that makes it go back to the calendar. */
export const returnToMonth = (month: string) => `?${contractParams.month}=${month}`;

/** Reads what the calendar wrote in the address of a contract. */
export const readContractParams = (params: URLSearchParams) => ({
  month: readMonth(params.get(contractParams.month)),
  date: readDate(params.get(contractParams.date) ?? ''),
});

/** In the address of the periods: the one to change. */
const periodParam = 'periode';

/** Address of a period to change, which then goes back to the calendar. */
export const periodAddress = (id: string, month: string) => ({
  pathname: creditedPeriodsPath,
  search: `?${new URLSearchParams({ [periodParam]: id, [contractParams.month]: month }).toString()}`,
});

export const readPeriodParams = (params: URLSearchParams) => ({
  id: params.get(periodParam),
  month: readMonth(params.get(contractParams.month)),
});

/** What a day of the calendar shows. */
export interface CalendarDay {
  entries: ContractEntry[];
  /** Contracts in progress that have no entry on that day. */
  otherContracts: Contract[];
  /** Absences and trainings. */
  periods: CreditedPeriod[];
}

/** Gives access to what each day shows. */
export function indexDays(
  contracts: Contract[],
  entries: ContractEntry[],
  periods: CreditedPeriod[],
) {
  const byDate = Map.groupBy(entries, ({ entry }) => entry.date);
  const includes = (one: { startDate: string; endDate: string }, date: string) =>
    one.startDate <= date && one.endDate >= date;
  return (date: string): CalendarDay => {
    const found = byDate.get(date) ?? [];
    return {
      entries: found,
      otherContracts: contracts.filter(
        (contract) =>
          includes(contract, date) && !found.some((one) => one.contract.id === contract.id),
      ),
      periods: periods.filter((period) => includes(period, date)),
    };
  };
}

/** Like a contract, a date is only done once the day is over. */
export const isDone = (date: string, today: string) => date < today;
