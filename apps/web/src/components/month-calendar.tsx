import type { Contract } from '@smi/schemas';
import { cn } from 'cn';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { lateDotClass, markColors, periodColors, todayColor } from '@/components/calendar-marks';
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
  listBars,
  listWeeks,
  monthOf,
  newContractAddress,
  periodAddress,
  type CalendarDay,
  type WeekBar,
} from '@/lib/calendar';
import { annexeLabels, shownStatus, statusLabels, summarize, summarizeWork } from '@/lib/contracts';
import { periodKindLabels } from '@/lib/credited-periods';
import { formatDay, formatPeriod, writeDate } from '@/lib/date';
import { formatDecimal } from '@/lib/number';
import { plural } from '@/lib/payments';

const weekdays = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
/** The other contracts and periods of a day are only counted. */
const maxLanes = 3;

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
              className="pb-2 text-center text-[0.8125rem] font-normal text-muted-foreground sm:px-2.5 sm:text-left"
            >
              <span className="uppercase sm:hidden">{weekday.slice(0, 1)}</span>
              <span className="max-sm:hidden">{weekday.slice(0, 3)}.</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block">
        {listWeeks(month).map((week, index) => (
          <Week key={index} week={week} {...props} />
        ))}
      </tbody>
    </table>
  );
}

const weekClass = 'grid grid-cols-7';

/** Height of the numbers and of a bar, that the days leave room for. */
const sizeClass =
  '[--day:3.625rem] [--head:2.375rem] [--lane:0.9375rem] sm:[--day:6.75rem] sm:[--head:2.75rem] sm:[--lane:2.125rem]';

function Week({ week, ...props }: CalendarProps & { week: (string | undefined)[] }) {
  const { dayOf, nameOf, today } = props;
  const bars = listBars(week, dayOf, today);
  const shown = bars.filter(({ lane }) => lane < maxLanes);
  const lanes = Math.max(0, ...bars.map(({ lane }) => Math.min(lane, maxLanes) + 1));
  const isCovering = (index: number) => (bar: WeekBar) =>
    bar.start <= index && bar.start + bar.span > index;
  return (
    <tr role="row" className={cn(weekClass, sizeClass)}>
      {week.map((date, index) => (
        // A single row and column, that the day fills. The bars lie over the days, which take the
        // clicks.
        <td
          key={index}
          role="cell"
          className={cn('relative grid min-w-0 border-t', index > 4 && date && 'bg-weekend')}
          style={{
            minHeight: `max(var(--day), calc(var(--head) + ${String(lanes)} * var(--lane) + 0.25rem))`,
          }}
        >
          {date !== undefined && <Day date={date} {...props} />}
          {shown
            .filter(({ start }) => start === index)
            .map((bar) => (
              <Bar key={bar.key} bar={bar} nameOf={nameOf} />
            ))}
          <HiddenCount
            count={bars.filter(({ lane }) => lane >= maxLanes).filter(isCovering(index)).length}
          />
        </td>
      ))}
    </tr>
  );
}

const barClass =
  'pointer-events-none absolute left-0.5 z-1 flex w-[calc(var(--span)*100%-0.25rem)] sm:left-1.25 sm:w-[calc(var(--span)*100%-0.625rem)]';

/** The days below describe the same to screen readers. */
function Bar({ bar, nameOf }: { bar: WeekBar; nameOf: CalendarProps['nameOf'] }) {
  const { lane, span, done, source, entries } = bar;
  const isPeriod = 'kind' in source;
  const isEmpty = !isPeriod && entries.length === 0;
  const text = isPeriod
    ? periodKindLabels[source.kind]
    : `${nameOf(source.employerId)}, ${summarizeWork(entries.map(({ entry }) => entry))}`;
  return (
    <span
      aria-hidden="true"
      data-slot="calendar-bar"
      className={cn(barClass, 'h-3 items-center sm:h-7.5')}
      style={
        {
          '--span': span,
          top: `calc(var(--head) + ${String(lane)} * var(--lane))`,
        } as CSSProperties
      }
    >
      {isEmpty ? (
        <span
          className={cn('h-0.75 w-full rounded-full border-none', markColors(source.annexe, true))}
        />
      ) : (
        <span
          className={cn(
            'h-full w-full rounded-sm sm:rounded-md sm:px-2 sm:text-[0.8125rem] sm:leading-6.5 sm:font-medium',
            isPeriod ? periodColors(source.kind, done) : markColors(source.annexe, done),
            'border-2',
          )}
        >
          <span className="block truncate max-sm:hidden">{text}</span>
        </span>
      )}
    </span>
  );
}

function HiddenCount({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 text-center text-xs leading-none text-muted-foreground sm:px-2.5 sm:text-left"
      style={{ top: `calc(var(--head) + ${String(maxLanes)} * var(--lane))` }}
    >
      +{count}
    </span>
  );
}

const dayClass =
  'flex min-w-0 items-start justify-center gap-1.5 py-1.25 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset sm:justify-start sm:px-1.5 sm:py-2';

function Day({ date, ...props }: CalendarProps & { date: string }) {
  const { dayOf, nameOf, today } = props;
  const [open, setOpen] = useState(false);
  const day = dayOf(date);
  const { entries, otherContracts, periods, isAnniversary } = day;
  const isToday = date === today;
  const number = (
    <span
      className={cn(
        'relative flex size-7 shrink-0 items-center justify-center rounded-full text-[0.9375rem] font-medium',
        isToday && todayColor,
        isAnniversary && 'ring-2 ring-primary',
      )}
    >
      {Number(date.slice(8))}
      {entries.some(({ state }) => state === 'late') && (
        <span className={cn(lateDotClass, 'top-0 right-0 size-2')} />
      )}
    </span>
  );
  const content = (
    <>
      {number}
      {isAnniversary && (
        <span className="min-w-0 truncate text-xs leading-7 font-medium max-sm:hidden">Anniv.</span>
      )}
    </>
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
        {content}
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
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger aria-label={description} className={dayClass} {...current}>
        {content}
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
