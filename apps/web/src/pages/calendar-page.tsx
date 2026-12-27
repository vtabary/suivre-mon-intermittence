import type { Contract, CreditedPeriod, Employer } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheckIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Outlet, useSearchParams, type To } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { CalendarLegend } from '@/components/calendar-marks';
import { FormError } from '@/components/form';
import { MonthCalendar } from '@/components/month-calendar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { entitlementsQuery } from '@/lib/entitlements';
import { describeGross, listEntries, sumUp, type ContractEntry } from '@/lib/payments';

/** Shows the dates of a month or of a year, which the address of the page keeps. */
export function CalendarPage() {
  const contracts = useQuery(contractsQuery);
  const employers = useQuery(employersQuery);
  const periods = useQuery(creditedPeriodsQuery);
  const entitlements = useQuery(entitlementsQuery);
  const error = contracts.error ?? employers.error ?? periods.error ?? entitlements.error;
  return (
    <Page title="Calendrier">
      <div className="grid gap-6">
        {error && <FormError>{describeError(error)}</FormError>}
        {contracts.data && employers.data && periods.data && entitlements.data ? (
          <CalendarViews
            contracts={contracts.data}
            employers={employers.data}
            periods={periods.data}
            anniversary={entitlements.data[0]?.anniversaryDate}
          />
        ) : (
          !error && <Loading />
        )}
      </div>
      <Outlet />
    </Page>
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
  const [params] = useSearchParams();
  const titleId = useId();
  const now = today();
  const year = readYear(params.get(calendarParams.year));
  const month = readMonth(params.get(calendarParams.month)) ?? monthOf(now);
  const period = year ?? month;
  // From a year, the view of the month opens the current one, or January of another year.
  const shownMonth = year === undefined || year === yearOf(month) ? month : `${year}-01`;

  const all = listEntries(contracts, now);
  const entries = all.filter(({ entry }) => entry.date.startsWith(`${period}-`));
  const names = new Map(employers.map(({ id, name }) => [id, name]));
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

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Vue du calendrier" className="flex gap-2">
          <ViewLink to={monthAddress(shownMonth)} isCurrent={year === undefined}>
            Mois
          </ViewLink>
          <ViewLink to={yearAddress(yearOf(period))} isCurrent={year !== undefined}>
            Année
          </ViewLink>
        </nav>
        <ButtonLink
          variant="outline"
          size="lg"
          to={year === undefined ? monthAddress(monthOf(now)) : yearAddress(yearOf(now))}
          replace
          preventScrollReset
        >
          <CalendarCheckIcon />
          Aujourd’hui
        </ButtonLink>
      </div>
      <Card>
        <CardHeader className="flex items-center justify-between gap-2">
          <MoveButton to={move(-1)} label={`${unit} ${previous}`}>
            <ChevronLeftIcon />
          </MoveButton>
          <CardTitle aria-live="polite" className="text-center">
            <h2 id={titleId} className="first-letter:uppercase">
              {year ?? formatMonth(month)}
            </h2>
          </CardTitle>
          <MoveButton to={move(1)} label={`${unit} ${next}`}>
            <ChevronRightIcon />
          </MoveButton>
        </CardHeader>
        <CardContent className="grid gap-4 max-sm:px-2">
          {year === undefined ? (
            <>
              <MonthCalendar
                key={month}
                month={month}
                labelledBy={titleId}
                dayOf={dayOf}
                nameOf={(id) => names.get(id) ?? 'Employeur inconnu'}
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
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{year === undefined ? 'Totaux du mois' : 'Totaux de l’année'}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Totals entries={entries} today={now} />
        </CardContent>
      </Card>
    </>
  );
}

interface ViewLinkProps {
  to: To;
  isCurrent: boolean;
  children: string;
}

function ViewLink({ to, isCurrent, children }: ViewLinkProps) {
  return (
    <ButtonLink
      variant={isCurrent ? 'default' : 'outline'}
      size="lg"
      to={to}
      aria-current={isCurrent ? 'page' : undefined}
    >
      {children}
    </ButtonLink>
  );
}

interface MoveButtonProps {
  /** Missing when there is nothing further. */
  to: To | undefined;
  label: string;
  children: ReactNode;
}

function MoveButton({ to, label, children }: MoveButtonProps) {
  return to === undefined ? (
    <Button type="button" variant="ghost" size="icon-lg" aria-label={label} disabled>
      {children}
    </Button>
  ) : (
    <ButtonLink
      variant="ghost"
      size="icon-lg"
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
    <dl className="grid gap-3 text-sm">
      {rows
        .filter(([, own]) => own.length > 0)
        .map(([label, own]) => (
          <div key={label} className="grid gap-1 last:border-t last:pt-3 last:font-medium">
            <dt className="font-medium">{label}</dt>
            <dd>{summarizeWork(own.map(({ entry }) => entry))}</dd>
            <dd>{describeGross(sumUp(own))}</dd>
          </div>
        ))}
    </dl>
  );
}
