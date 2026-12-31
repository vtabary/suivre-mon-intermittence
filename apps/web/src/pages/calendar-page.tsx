import type { Contract, CreditedPeriod, Employer } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { cn } from 'cn';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Link, Outlet, useSearchParams, type To } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { CalendarLegend } from '@/components/calendar-marks';
import { FormError } from '@/components/form';
import { MonthCalendar } from '@/components/month-calendar';
import { MonthDates } from '@/components/month-dates';
import { Button } from '@/components/ui/button';
import { YearCalendar } from '@/components/year-calendar';
import { Loading } from '@/layout/loading';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import {
  addMonths,
  addYears,
  calendarParams,
  indexDays,
  isDone,
  monthAddress,
  monthOf,
  readMonth,
  readYear,
  yearAddress,
  yearOf,
} from '@/lib/calendar';
import { contractsQuery, summarizeWork } from '@/lib/contracts';
import { creditedPeriodsQuery } from '@/lib/credited-periods';
import { formatMonth, today } from '@/lib/date';
import { employersQuery } from '@/lib/employers';
import { anniversaryOfRights, entitlementsQuery } from '@/lib/entitlements';
import { useWideScreen } from '@/lib/media';
import { describeGross, listEntries, sumUp, type ContractEntry } from '@/lib/payments';

/** Shows the dates of a month or of a year, which the address of the page keeps. */
export function CalendarPage() {
  const contracts = useQuery(contractsQuery);
  const employers = useQuery(employersQuery);
  const periods = useQuery(creditedPeriodsQuery);
  const entitlements = useQuery(entitlementsQuery);
  const error = contracts.error ?? employers.error ?? periods.error ?? entitlements.error;
  return (
    <Page title="Calendrier" actions={<ViewSwitch />}>
      <div className="grid gap-6">
        {error && <FormError>{describeError(error)}</FormError>}
        {contracts.data && employers.data && periods.data && entitlements.data ? (
          <CalendarViews
            contracts={contracts.data}
            employers={employers.data}
            periods={periods.data}
            anniversary={anniversaryOfRights(entitlements.data[0])}
          />
        ) : (
          !error && <Loading />
        )}
      </div>
      <Outlet />
    </Page>
  );
}

/** What the address of the page shows: a month, or a year. */
function useShownPeriod() {
  const [params] = useSearchParams();
  const year = readYear(params.get(calendarParams.year));
  const month = readMonth(params.get(calendarParams.month)) ?? monthOf(today());
  return { year, month };
}

function ViewSwitch() {
  const { year, month } = useShownPeriod();
  // From a year, the view of the month opens the current one, or January of another year.
  const shownMonth = year === undefined || year === yearOf(month) ? month : `${year}-01`;
  return (
    <nav
      aria-label="Vue du calendrier"
      className="inline-flex rounded-xl bg-secondary p-0.75 text-[0.9375rem]"
    >
      <ViewLink to={monthAddress(shownMonth)} isCurrent={year === undefined}>
        Mois
      </ViewLink>
      <ViewLink to={yearAddress(year ?? yearOf(month))} isCurrent={year !== undefined}>
        Année
      </ViewLink>
    </nav>
  );
}

interface CalendarViewsProps {
  contracts: Contract[];
  employers: Employer[];
  periods: CreditedPeriod[];
  /** Of the latest rights, which replace the previous ones. */
  anniversary: string | undefined;
}

function CalendarViews({ contracts, employers, periods, anniversary }: CalendarViewsProps) {
  const isWide = useWideScreen();
  const { year, month } = useShownPeriod();
  const titleId = useId();
  const now = today();
  const period = year ?? month;

  const all = listEntries(contracts, now);
  const entries = all.filter(({ entry }) => entry.date.startsWith(`${period}-`));
  const names = new Map(employers.map(({ id, name }) => [id, name]));
  const nameOf = (id: string) => names.get(id) ?? 'Employeur inconnu';
  const dayOf = indexDays(contracts, all, periods, anniversary);

  const move = (count: number) => {
    if (year === undefined) {
      const moved = addMonths(month, count);
      return moved && monthAddress(moved);
    }
    const moved = addYears(year, count);
    return moved && yearAddress(moved);
  };
  const unit = year === undefined ? 'Mois' : 'Année';
  const [previous, next] =
    year === undefined ? ['précédent', 'suivant'] : ['précédente', 'suivante'];

  const current = (
    <ButtonLink
      variant="outline"
      className="h-11 border-input bg-card px-4 text-[0.9375rem]"
      to={year === undefined ? monthAddress(monthOf(now)) : yearAddress(yearOf(now))}
      replace
      preventScrollReset
    >
      Aujourd’hui
    </ButtonLink>
  );
  return (
    <div className="grid gap-x-10 gap-y-7 xl:grid-cols-[minmax(0,1fr)_18.5rem] xl:items-start">
      <section aria-labelledby={titleId} className="grid min-w-0 gap-3 md:gap-4.5">
        {!isWide && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ViewSwitch />
            {current}
          </div>
        )}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 max-md:-mx-3 max-md:flex-1 max-md:justify-between md:-ml-3">
            <MoveButton to={move(-1)} label={`${unit} ${previous}`}>
              <ChevronLeftIcon />
            </MoveButton>
            <h2
              id={titleId}
              aria-live="polite"
              className="text-center text-xl leading-tight font-bold first-letter:uppercase md:text-[1.375rem]"
            >
              {year ?? formatMonth(month)}
            </h2>
            <MoveButton to={move(1)} label={`${unit} ${next}`}>
              <ChevronRightIcon />
            </MoveButton>
          </div>
          {isWide && current}
        </div>
        {year === undefined ? (
          <>
            <MonthCalendar
              key={month}
              month={month}
              labelledBy={titleId}
              dayOf={dayOf}
              nameOf={nameOf}
              today={now}
            />
            <CalendarLegend />
          </>
        ) : (
          <YearCalendar
            year={year}
            entries={entries}
            periods={periods}
            anniversary={anniversary}
            dayOf={dayOf}
            today={now}
          />
        )}
      </section>
      <div className="grid min-w-0 gap-7">
        {year === undefined && (
          <MonthDates
            month={month}
            contracts={contracts}
            periods={periods}
            nameOf={nameOf}
            today={now}
          />
        )}
        <section className="grid gap-3.5 xl:px-5.5">
          <h2 className="text-xl leading-tight font-bold">
            {year === undefined ? 'Totaux du mois' : 'Totaux de l’année'}
          </h2>
          <Totals entries={entries} today={now} />
        </section>
      </div>
    </div>
  );
}

interface ViewLinkProps {
  to: To;
  isCurrent: boolean;
  children: string;
}

function ViewLink({ to, isCurrent, children }: ViewLinkProps) {
  return (
    <Link
      to={to}
      aria-current={isCurrent ? 'page' : undefined}
      className={cn(
        'flex h-10 items-center rounded-[0.5625rem] px-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring',
        isCurrent
          ? 'bg-card font-semibold text-primary'
          : 'font-medium text-soft-foreground hover:text-foreground',
      )}
    >
      {children}
    </Link>
  );
}

const moveClass = "size-11 text-soft-foreground [&_svg:not([class*='size-'])]:size-5";

interface MoveButtonProps {
  /** Missing when there is nothing further. */
  to: To | undefined;
  label: string;
  children: ReactNode;
}

function MoveButton({ to, label, children }: MoveButtonProps) {
  return to === undefined ? (
    <Button
      type="button"
      variant="ghost"
      size="icon-lg"
      className={moveClass}
      aria-label={label}
      disabled
    >
      {children}
    </Button>
  ) : (
    <ButtonLink
      variant="ghost"
      size="icon-lg"
      className={moveClass}
      to={to}
      replace
      preventScrollReset
      aria-label={label}
    >
      {children}
    </ButtonLink>
  );
}

function Totals({ entries, today }: { entries: ContractEntry[]; today: string }) {
  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">Aucune date.</p>;
  }
  const done = entries.filter(({ entry }) => isDone(entry.date, today));
  const planned = entries.filter(({ entry }) => !isDone(entry.date, today));
  const rows: [string, ContractEntry[]][] = [
    ['Passées', done],
    ['Aujourd’hui ou à venir', planned],
    ['Total', entries],
  ];
  return (
    <dl className="grid gap-2.5 text-[0.9375rem]">
      {rows
        .filter(([, own]) => own.length > 0)
        .map(([label, own]) => (
          <div
            key={label}
            className="flex justify-between gap-3 last:border-t last:border-border-strong last:pt-2.5 last:font-semibold"
          >
            <dt>{label}</dt>
            <dd className="max-w-2/3 shrink-0 text-right">
              {summarizeWork(own.map(({ entry }) => entry))}
              <span className="block text-sm font-normal text-pretty text-muted-foreground">
                {describeGross(sumUp(own))}
              </span>
            </dd>
          </div>
        ))}
    </dl>
  );
}
