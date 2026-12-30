import type { CreditedPeriod } from '@smi/schemas';
import { cn } from 'cn';
import { Link } from 'react-router';
import {
  contractDayColor,
  lateDotClass,
  markColors,
  periodColors,
  todayColor,
} from '@/components/calendar-marks';
import {
  isDone,
  listMonths,
  listOfMonth,
  listWeeks,
  monthAddress,
  monthOf,
  type CalendarDay,
} from '@/lib/calendar';
import { summarizeWork } from '@/lib/contracts';
import { periodKindLabels } from '@/lib/credited-periods';
import { formatMonth, formatPeriod } from '@/lib/date';
import { filterEntries, plural, type ContractEntry } from '@/lib/payments';

interface YearCalendarProps {
  year: string;
  entries: ContractEntry[];
  periods: CreditedPeriod[];
  /** Last day of the latest rights. */
  anniversary: string | undefined;
  dayOf: (date: string) => CalendarDay;
  today: string;
}

/** Overview of the months of a year, which open one by one. */
export function YearCalendar({
  year,
  entries,
  periods,
  anniversary,
  dayOf,
  today,
}: YearCalendarProps) {
  return (
    <ul aria-label="Mois" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
      {listMonths(year).map((month) => {
        const own = entries.filter(({ entry }) => monthOf(entry.date) === month);
        const lateCount = new Set(
          filterEntries(own, { state: 'late' }).map(({ contract }) => contract.id),
        ).size;
        const kinds = new Set(
          listOfMonth(periods, month).map(({ kind }) => periodKindLabels[kind]),
        );
        return (
          <li key={month}>
            <Link
              to={monthAddress(month)}
              className="flex h-full flex-col gap-2 rounded-xl border bg-card p-2 outline-none hover:border-ring focus-visible:ring-[3px] focus-visible:ring-ring sm:p-3"
            >
              <span className="font-heading text-base leading-tight font-bold first-letter:uppercase">
                {formatMonth(month)}
              </span>
              <span aria-hidden="true" className="grid grid-cols-7 gap-px">
                {listWeeks(month)
                  .flat()
                  .map((date, index) => (
                    <SmallDay key={index} date={date} dayOf={dayOf} today={today} />
                  ))}
              </span>
              <span className="mt-auto text-xs text-muted-foreground">
                {own.length === 0 ? 'Aucune date' : summarizeWork(own.map(({ entry }) => entry))}
              </span>
              {kinds.size > 0 && (
                <span className="text-xs text-muted-foreground">{[...kinds].join(' · ')}</span>
              )}
              {anniversary !== undefined && monthOf(anniversary) === month && (
                <span className="text-xs font-medium">
                  Date anniversaire : {formatPeriod(anniversary, anniversary)}
                </span>
              )}
              {lateCount > 0 && (
                <span className="text-xs font-medium text-destructive">
                  {plural(lateCount, 'contrat reste', 'contrats restent')} à payer
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

interface SmallDayProps extends Pick<YearCalendarProps, 'dayOf' | 'today'> {
  date: string | undefined;
}

function SmallDay({ date, dayOf, today }: SmallDayProps) {
  if (date === undefined) return <span />;
  const { entries, otherContracts, periods, isAnniversary } = dayOf(date);
  const annexe = entries[0]?.contract.annexe;
  const kind = periods[0]?.kind;
  const done = isDone(date, today);
  return (
    <span
      className={cn(
        'relative flex aspect-square items-center justify-center rounded-sm text-[0.625rem] sm:text-xs',
        annexe !== undefined
          ? markColors(annexe, done)
          : kind !== undefined
            ? periodColors(kind, done)
            : otherContracts.length > 0 && contractDayColor,
        isAnniversary && 'ring-2 ring-primary',
        date === today && todayColor,
      )}
    >
      {Number(date.slice(8))}
      {entries.some(({ state }) => state === 'late') && (
        <span className={cn(lateDotClass, '-top-0.5 -right-0.5 size-1.5')} />
      )}
    </span>
  );
}
