import { cn } from 'cn';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Hint } from '@/components/hint';
import { linkFocusClass, titleClass } from '@/components/home-sections';
import { filterContracts, filterParams, periodOfMonth } from '@/lib/contract-filter';
import { contractsPath } from '@/lib/contracts';
import { formatMonth, nameShortMonth } from '@/lib/date';
import { formatDecimal } from '@/lib/number';
import { formatHours, monthlyHours, totalOfMonth, type MonthlyHours } from '@/lib/progress';
import type { ProgressData } from '@/lib/use-progress';

/** Height of the highest bar, in rems. */
const chartHeight = 8;

/**
 * Hours of work kept each month of the search, with a dashed part for the planned dates, and a
 * hatched one above for those that wait for a signature. A month leads to its contracts.
 */
export function MonthsSection({ data }: { data: ProgressData }) {
  const { progress, contracts, today } = data;
  const months = monthlyHours(progress);
  if (months.length === 0) return null;
  const highest = Math.max(...months.map(totalOfMonth), 1);
  const hasPending = months.some(({ pending }) => pending > 0);
  const heightOf = (hours: number) => ({
    height: `${String((hours / highest) * chartHeight)}rem`,
  });
  const hasContracts = (month: string) =>
    filterContracts(contracts, periodOfMonth(month), today).length > 0;
  return (
    <section aria-labelledby="months">
      <h2 id="months" className={cn('mb-3', titleClass)}>
        Heures par mois
      </h2>
      <ul
        aria-labelledby="months"
        className="grid auto-cols-fr grid-flow-col gap-1 text-center text-xs max-[359px]:text-[0.5625rem] sm:gap-1.5"
      >
        {months.map((hours) => (
          <li key={hours.month} className="grid min-w-0">
            <MonthLink month={hours.month} hasContracts={hasContracts(hours.month)}>
              <span className="sr-only">{describeMonth(hours)}</span>
              <span aria-hidden="true" className="grid gap-0.75">
                <span className="font-semibold">{formatDecimal(totalOfMonth(hours))}</span>
                {hours.pending > 0 && (
                  <span
                    data-slot="pending-hours"
                    className="rounded-[0.3125rem] border border-primary bg-[repeating-linear-gradient(-45deg,var(--primary)_0_2px,transparent_2px_6px)]"
                    style={heightOf(hours.pending)}
                  />
                )}
                {hours.planned > 0 && (
                  <span
                    className="rounded-[0.3125rem] border-2 border-dashed border-primary"
                    style={heightOf(hours.planned)}
                  />
                )}
                {hours.done > 0 && (
                  <span className="rounded-[0.3125rem] bg-primary" style={heightOf(hours.done)} />
                )}
                <span className="mt-0.5 text-muted-foreground group-hover:text-foreground group-hover:underline">
                  {nameShortMonth(hours.month)}
                </span>
              </span>
            </MonthLink>
          </li>
        ))}
      </ul>
      <Hint className="mt-3">
        Choisissez un mois pour voir ses contrats. En pointillés : dates prévues.{' '}
        {hasPending && 'Hachurées : dates en attente de signature. '}Ce sont les heures retenues
        après les plafonds mensuels, hors enseignement, formations et absences.
      </Hint>
    </section>
  );
}

interface MonthLinkProps {
  month: string;
  /** Without any, the list would be empty: there is no link. */
  hasContracts: boolean;
  children: ReactNode;
}

/** Column of a month. The link covers its whole height, to be easy to reach on a phone. */
function MonthLink({ month, hasContracts, children }: MonthLinkProps) {
  const className = 'flex min-w-0 flex-col justify-end';
  if (!hasContracts) return <div className={className}>{children}</div>;
  const { from, to } = periodOfMonth(month);
  const search = new URLSearchParams({ [filterParams.from]: from, [filterParams.to]: to });
  return (
    <Link
      to={{ pathname: contractsPath, search: search.toString() }}
      className={cn('group rounded-md hover:bg-muted', className, linkFocusClass)}
    >
      {children}
    </Link>
  );
}

/** For example "janvier 2027 : 0 h faites, 48 h prévues, 36 h en attente de signature". */
function describeMonth({ month, done, planned, pending }: MonthlyHours): string {
  const signed = `${formatMonth(month)} : ${formatHours(done)} faites, ${formatHours(planned)} prévues`;
  return pending > 0 ? `${signed}, ${formatHours(pending)} en attente de signature` : signed;
}
