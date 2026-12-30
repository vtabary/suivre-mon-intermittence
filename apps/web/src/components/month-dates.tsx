import type { Contract, CreditedPeriod } from '@smi/schemas';
import { cn } from 'cn';
import type { ReactNode } from 'react';
import { Link, type To } from 'react-router';
import { markColors, periodColors } from '@/components/calendar-marks';
import { PaymentBadge } from '@/components/contract-badges';
import { Badge } from '@/components/ui/badge';
import { contractAddress, isDone, listOfMonth, monthOf, periodAddress } from '@/lib/calendar';
import { statusLabels, summarize } from '@/lib/contracts';
import { periodKindLabels } from '@/lib/credited-periods';
import { formatPeriod } from '@/lib/date';
import { formatDecimal } from '@/lib/number';
import { isPaymentShown, paymentOfContract } from '@/lib/payments';

interface MonthDatesProps {
  month: string;
  contracts: Contract[];
  periods: CreditedPeriod[];
  nameOf: (employerId: string) => string;
  today: string;
}

/** Contracts and periods of a month, which the bars of a phone have no room to name. */
export function MonthDates({ month, contracts, periods, nameOf, today }: MonthDatesProps) {
  const items = [
    ...listOfMonth(contracts, month).map((contract) => {
      const own = contract.entries.filter(({ date }) => monthOf(date) === month);
      const payment = paymentOfContract(contract, today);
      const { id, label, annexe, status, startDate, endDate } = contract;
      return {
        startDate,
        element: (
          <Item
            key={id}
            to={contractAddress(id, month)}
            color={markColors(annexe, isDone(endDate, today))}
            period={formatPeriod(startDate, endDate)}
            title={nameOf(contract.employerId)}
            details={[label, own.length > 0 ? summarize(own) : 'Aucune date saisie ce mois-ci']}
          >
            {status === 'pending' && <Badge variant="outline">{statusLabels.pending}</Badge>}
            {isPaymentShown(contract, payment) && <PaymentBadge state={payment} />}
          </Item>
        ),
      };
    }),
    ...listOfMonth(periods, month).map(({ id, kind, startDate, endDate, hours }) => ({
      startDate,
      element: (
        <Item
          key={id}
          to={periodAddress(id, month)}
          isDrawer
          color={periodColors(kind, isDone(endDate, today))}
          period={formatPeriod(startDate, endDate)}
          title={periodKindLabels[kind]}
          details={[hours === null ? '' : `${formatDecimal(hours)} h`]}
        />
      ),
    })),
  ].sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (items.length === 0) return null;
  return (
    <section
      aria-labelledby="month-dates"
      className="xl:rounded-2xl xl:border xl:bg-card xl:px-5.5 xl:pt-5 xl:pb-2"
    >
      <h2 id="month-dates" className="text-xl leading-tight font-bold">
        Dates du mois
      </h2>
      <ul aria-labelledby="month-dates" className="divide-y">
        {items.map(({ element }) => element)}
      </ul>
    </section>
  );
}

interface ItemProps {
  to: To;
  /** Opens over the calendar, which must not move. */
  isDrawer?: boolean;
  color: string;
  period: string;
  title: string;
  /** Lines below the title. Those that are empty are left out. */
  details: string[];
  children?: ReactNode;
}

function Item({ to, isDrawer = false, color, period, title, details, children }: ItemProps) {
  return (
    <li>
      <Link
        to={to}
        preventScrollReset={isDrawer}
        className="group flex gap-3.5 rounded-sm py-3.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <span aria-hidden="true" className={cn('w-3 shrink-0 rounded-sm', color, 'border-2')} />
        <span className="grid min-w-0 flex-1 gap-0.5 text-sm text-muted-foreground">
          <span>{period}</span>{' '}
          <span className="text-[0.9375rem] font-semibold break-words text-foreground underline-offset-4 group-hover:underline">
            {title}
          </span>
          {details
            .filter((detail) => detail !== '')
            .map((detail) => (
              <span key={detail} className="break-words">
                {' '}
                {detail}
              </span>
            ))}
          <span className="mt-1 flex flex-wrap gap-1.5 empty:hidden">{children}</span>
        </span>
      </Link>
    </li>
  );
}
