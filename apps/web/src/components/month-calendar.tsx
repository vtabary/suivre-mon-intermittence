import type { Contract } from '@smi/schemas';
import { cn } from 'cn';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { contractDayColor, EntryMark } from '@/components/calendar-marks';
import { AnnexeBadge, PaymentBadge } from '@/components/contract-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  isDone,
  listWeeks,
  monthOf,
  newContractAddress,
  returnToMonth,
  type CalendarDay,
} from '@/lib/calendar';
import { annexeLabels, contractsPath, shownStatus, statusLabels, summarize } from '@/lib/contracts';
import { formatDay, formatPeriod, writeDate } from '@/lib/date';
import { plural } from '@/lib/payments';

const weekdays = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
/** The other entries of a day are only counted. */
const maxMarks = 3;

interface CalendarProps {
  dayOf: (date: string) => CalendarDay;
  nameOf: (employerId: string) => string;
  today: string;
}

interface MonthCalendarProps extends CalendarProps {
  month: string;
  /** Element that names the table. */
  labelledBy: string;
}

/** Days of a month, which open what they contain, or a new contract when they are empty. */
export function MonthCalendar({ month, labelledBy, ...props }: MonthCalendarProps) {
  return (
    // Laid out as a grid: browsers disagree on the height of what fills the cell of a table. The
    // roles keep the meaning that some of them drop along with the usual layout.
    <table role="table" aria-labelledby={labelledBy} className="block">
      <thead role="rowgroup" className="block">
        <tr role="row" className={weekClass}>
          {weekdays.map((weekday) => (
            <th
              key={weekday}
              role="columnheader"
              scope="col"
              abbr={weekday}
              className="flex h-8 items-center justify-center text-xs font-normal text-muted-foreground"
            >
              {weekday.slice(0, 3)}.
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block border-r border-b">
        {listWeeks(month).map((week, index) => (
          <tr key={index} role="row" className={weekClass}>
            {week.map((date, weekday) => (
              // A single row and column, that the day fills.
              <td key={weekday} role="cell" className="grid min-w-0 border-t border-l">
                {date !== undefined && <Day date={date} {...props} />}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const weekClass = 'grid grid-cols-7';

const dayClass =
  'flex min-h-18 min-w-0 flex-col gap-0.5 p-0.5 max-[359px]:px-px text-left outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset sm:min-h-24 sm:p-1';

function Day({ date, ...props }: CalendarProps & { date: string }) {
  const { dayOf, nameOf, today } = props;
  const day = dayOf(date);
  const { entries, otherContracts } = day;
  const isToday = date === today;
  const number = (
    <span
      className={cn(
        'flex size-6 items-center justify-center self-center rounded-full text-xs sm:self-start',
        isToday && 'bg-primary font-bold text-primary-foreground',
      )}
    >
      {Number(date.slice(8))}
    </span>
  );
  const current = isToday ? { 'aria-current': 'date' as const } : {};

  if (entries.length === 0 && otherContracts.length === 0) {
    return (
      <Link
        to={newContractAddress(date)}
        aria-label={`Ajouter un contrat le ${formatDay(date)}`}
        className={dayClass}
        {...current}
      >
        {number}
      </Link>
    );
  }
  const description = [
    formatDay(date),
    ...entries.map(({ contract, state }) =>
      [
        nameOf(contract.employerId),
        annexeLabels[contract.annexe],
        state === 'paid' ? 'payée' : 'à payer',
      ].join(', '),
    ),
    ...otherContracts.map(({ employerId }) => `en contrat, ${nameOf(employerId)}`),
  ].join(' ; ');
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={description}
          className={cn(dayClass, entries.length === 0 && contractDayColor)}
          {...current}
        >
          {number}
          {entries.slice(0, maxMarks).map(({ entry, contract, state }) => (
            <EntryMark
              key={entry.id}
              annexe={contract.annexe}
              done={isDone(date, today)}
              payment={state}
              name={nameOf(contract.employerId)}
            />
          ))}
          {entries.length > maxMarks && (
            <span className="text-center text-xs sm:text-left">+{entries.length - maxMarks}</span>
          )}
        </button>
      </DialogTrigger>
      <DialogContent>
        <DayDetail date={date} day={day} nameOf={nameOf} today={today} />
      </DialogContent>
    </Dialog>
  );
}

interface DayDetailProps extends Omit<CalendarProps, 'dayOf'> {
  date: string;
  day: CalendarDay;
}

function DayDetail({ date, day: { entries, otherContracts }, nameOf, today }: DayDetailProps) {
  const item = (key: string, contract: Contract, summary: string, payment?: ReactNode) => (
    <li key={key} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <div className="grid min-w-0 gap-1 text-sm">
        <p className="font-medium break-words">{nameOf(contract.employerId)}</p>
        {contract.label !== '' && <p className="break-words">{contract.label}</p>}
        <p className="text-muted-foreground">{summary}</p>
        <p className="flex flex-wrap gap-2">
          <AnnexeBadge annexe={contract.annexe} />
          <Badge variant="outline">{statusLabels[shownStatus(contract, today)]}</Badge>
          {payment}
        </p>
      </div>
      <Button asChild variant="outline" size="lg">
        <Link
          to={{
            pathname: `${contractsPath}/${contract.id}`,
            search: returnToMonth(monthOf(date)),
          }}
          aria-label={`Modifier ${nameOf(contract.employerId)}, ${summary}`}
        >
          Modifier
        </Link>
      </Button>
    </li>
  );
  return (
    <>
      <DialogTitle className="first-letter:uppercase">{formatDay(date)}</DialogTitle>
      <DialogDescription>
        {entries.length === 0
          ? 'Aucune date saisie ce jour, compris dans un contrat.'
          : `${plural(entries.length, 'date saisie', 'dates saisies')} ce jour.`}
      </DialogDescription>
      <ul aria-label="Contrats du jour" className="divide-y">
        {entries.map(({ entry, contract, state }) =>
          item(
            entry.id,
            contract,
            summarize([entry]),
            <PaymentBadge state={state} paidLabel={`Payée le ${writeDate(entry.paidOn ?? '')}`} />,
          ),
        )}
        {otherContracts.map((contract) =>
          item(
            contract.id,
            contract,
            `Contrat : ${formatPeriod(contract.startDate, contract.endDate)}`,
          ),
        )}
      </ul>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" size="lg">
            Fermer
          </Button>
        </DialogClose>
        <Button asChild size="lg">
          <Link to={newContractAddress(date)}>Ajouter un contrat</Link>
        </Button>
      </DialogFooter>
    </>
  );
}
