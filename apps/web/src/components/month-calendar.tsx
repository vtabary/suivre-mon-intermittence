import type { Contract } from '@smi/schemas';
import { cn } from 'cn';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import {
  AnniversaryMark,
  contractDayColor,
  EntryMark,
  PeriodMark,
} from '@/components/calendar-marks';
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
  contractAddress,
  isDone,
  listWeeks,
  monthOf,
  newContractAddress,
  periodAddress,
  type CalendarDay,
} from '@/lib/calendar';
import { annexeLabels, shownStatus, statusLabels, summarize } from '@/lib/contracts';
import { periodKindLabels } from '@/lib/credited-periods';
import { formatDay, formatPeriod, writeDate } from '@/lib/date';
import { formatDecimal } from '@/lib/number';
import { plural } from '@/lib/payments';

const weekdays = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
/** The other entries and periods of a day are only counted. */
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
  const [open, setOpen] = useState(false);
  const day = dayOf(date);
  const { entries, otherContracts, periods, isAnniversary } = day;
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

  if (entries.length + otherContracts.length + periods.length === 0) {
    return (
      <Link
        to={newContractAddress(date)}
        preventScrollReset
        aria-label={`Ajouter un contrat le ${formatDay(date)}${isAnniversary ? ', date anniversaire' : ''}`}
        className={dayClass}
        {...current}
      >
        {number}
        {isAnniversary && <AnniversaryMark />}
      </Link>
    );
  }
  const description = [
    formatDay(date),
    ...(isAnniversary ? ['date anniversaire'] : []),
    ...entries.map(({ contract, state }) =>
      [
        nameOf(contract.employerId),
        annexeLabels[contract.annexe],
        state === 'paid' ? 'payée' : 'à payer',
      ].join(', '),
    ),
    ...otherContracts.map(({ employerId }) => `en contrat, ${nameOf(employerId)}`),
    ...periods.map(({ kind }) => periodKindLabels[kind]),
  ].join(' ; ');
  const done = isDone(date, today);
  const marks = [
    ...entries.map(({ entry, contract, state }) => (
      <EntryMark
        key={entry.id}
        annexe={contract.annexe}
        done={done}
        payment={state}
        name={nameOf(contract.employerId)}
      />
    )),
    ...periods.map(({ id, kind }) => <PeriodMark key={id} kind={kind} done={done} />),
  ];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        aria-label={description}
        className={cn(
          dayClass,
          entries.length === 0 && otherContracts.length > 0 && contractDayColor,
        )}
        {...current}
      >
        {number}
        {isAnniversary && <AnniversaryMark />}
        {marks.slice(0, maxMarks)}
        {marks.length > maxMarks && (
          <span className="text-center text-xs sm:text-left">+{marks.length - maxMarks}</span>
        )}
      </DialogTrigger>
      <DialogContent>
        <DayDetail
          date={date}
          day={day}
          nameOf={nameOf}
          today={today}
          onLeave={() => {
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

interface DayDetailProps extends Omit<CalendarProps, 'dayOf'> {
  date: string;
  day: CalendarDay;
  /** Closes the dialog, since a drawer opens in its place. */
  onLeave: () => void;
}

function DayDetail({ date, day, nameOf, today, onLeave }: DayDetailProps) {
  const { entries, otherContracts, periods, isAnniversary } = day;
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
      <ButtonLink
        size="lg"
        preventScrollReset
        onClick={onLeave}
        variant="outline"
        to={contractAddress(contract.id, monthOf(date))}
        aria-label={`Modifier ${nameOf(contract.employerId)}, ${summary}`}
      >
        <PencilIcon />
        Modifier
      </ButtonLink>
    </li>
  );
  return (
    <>
      <DialogTitle className="first-letter:uppercase">{formatDay(date)}</DialogTitle>
      <DialogDescription>
        {entries.length === 0
          ? `Aucune date saisie ce jour${otherContracts.length > 0 ? ', compris dans un contrat' : ''}.`
          : `${plural(entries.length, 'date saisie', 'dates saisies')} ce jour.`}
      </DialogDescription>
      {isAnniversary && (
        <p className="text-sm font-medium">Date anniversaire : dernier jour de votre droit.</p>
      )}
      <ul aria-label="Contrats du jour" className="divide-y empty:hidden">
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
      {periods.length > 0 && (
        <ul aria-label="Absences et formations du jour" className="divide-y">
          {periods.map(({ id, kind, startDate, endDate, hours }) => (
            <li
              key={id}
              className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
            >
              <div className="grid min-w-0 gap-1 text-sm">
                <p className="font-medium">{periodKindLabels[kind]}</p>
                <p className="text-muted-foreground">
                  {formatPeriod(startDate, endDate)}
                  {hours !== null && ` · ${formatDecimal(hours)} h`}
                </p>
              </div>
              <ButtonLink
                size="lg"
                preventScrollReset
                onClick={onLeave}
                variant="outline"
                to={periodAddress(id, monthOf(date))}
                aria-label={`Modifier ${periodKindLabels[kind]}`}
              >
                <PencilIcon />
                Modifier
              </ButtonLink>
            </li>
          ))}
        </ul>
      )}
      <DialogFooter>
        <DialogClose render={<Button variant="outline" size="lg" />}>Fermer</DialogClose>
        <ButtonLink size="lg" to={newContractAddress(date)} preventScrollReset onClick={onLeave}>
          <PlusIcon />
          Ajouter un contrat
        </ButtonLink>
      </DialogFooter>
    </>
  );
}
