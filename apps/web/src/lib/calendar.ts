import {
  civilDateSchema,
  contractDateMax,
  contractDateMin,
  countDays,
  type Contract,
  type CreditedPeriod,
} from '@smi/schemas';
import type { ContractEntry } from '@/lib/payments';

export const calendarPath = '/calendrier';

/** Names of the parameters in the addresses. */
export const calendarParams = { month: 'mois', year: 'annee' };
/** In the address of a new contract: its day. */
const dateParam = 'date';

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

/** Addresses of the drawers that open over a month of the calendar. */
export const calendarContractsPath = `${calendarPath}/contrats`;
export const calendarPeriodsPath = `${calendarPath}/periodes`;

export const newContractAddress = (date: string) => ({
  pathname: `${calendarContractsPath}/nouveau`,
  search: `${monthAddress(monthOf(date)).search}&${dateParam}=${date}`,
});
export const contractAddress = (id: string, month: string) => ({
  pathname: `${calendarContractsPath}/${encodeURIComponent(id)}`,
  search: monthAddress(month).search,
});
export const periodAddress = (id: string, month: string) => ({
  pathname: `${calendarPeriodsPath}/${encodeURIComponent(id)}`,
  search: monthAddress(month).search,
});

/** Reads the day of a new contract. */
export const readNewDate = (params: URLSearchParams) => readDate(params.get(dateParam) ?? '');

/** Rest of the address, which belongs to the page below. */
export function withoutNewDate(params: URLSearchParams): string {
  const kept = new URLSearchParams(params);
  kept.delete(dateParam);
  return kept.size === 0 ? '' : `?${kept.toString()}`;
}

/** What a day of the calendar shows. */
export interface CalendarDay {
  entries: ContractEntry[];
  /** Contracts in progress that have no entry on that day. */
  otherContracts: Contract[];
  /** Absences and trainings. */
  periods: CreditedPeriod[];
  /** Last day of the latest rights. */
  isAnniversary: boolean;
}

/** Gives access to what each day shows. */
export function indexDays(
  contracts: Contract[],
  entries: ContractEntry[],
  periods: CreditedPeriod[],
  anniversary?: string,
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
      isAnniversary: date === anniversary,
    };
  };
}

/** Like a contract, a date is only done once the day is over. */
export const isDone = (date: string, today: string) => date < today;
