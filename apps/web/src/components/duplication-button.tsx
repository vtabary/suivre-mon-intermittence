import { contractDateMax, contractDateMin, contractMaxEntries } from '@smi/schemas';
import { CopyPlusIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { formatDay, formatPeriod, toCivilDate, toLocalDate } from '@/lib/date';

interface DuplicationButtonProps {
  /** Names the entry to copy, for example "Date 1". */
  title: string;
  /** Date of the entry to copy. Empty while it is unknown. */
  date: string;
  /** Bounds of the contract. Empty while they are unknown. */
  startDate: string;
  endDate: string;
  /** Dates of all the entries of the contract. Empty for those that are unknown. */
  enteredDates: string[];
  /** Receives the chosen days in order. */
  onDuplicate: (dates: string[]) => void;
}

/** Copies an entry to the days chosen in a calendar. */
export function DuplicationButton(props: DuplicationButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="outline" size="lg" aria-label={`Dupliquer : ${props.title}`} />}
      >
        <CopyPlusIcon />
        Dupliquer
      </DialogTrigger>
      <DialogContent>
        <DayChoice
          {...props}
          onDuplicate={(dates) => {
            props.onDuplicate(dates);
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Content of the dialog, which forgets the chosen days once closed. */
function DayChoice({
  title,
  date,
  startDate,
  endDate,
  enteredDates,
  onDuplicate,
}: DuplicationButtonProps) {
  const [days, setDays] = useState<Date[]>([]);
  const first = startDate || contractDateMin;
  const last = endDate || contractDateMax;
  const entered = enteredDates.filter((one) => one !== '');
  const shownFirst = date || startDate || entered[0];
  // An entry without a date takes the first of the chosen days.
  const count = enteredDates.length + days.length - (date === '' ? 1 : 0);
  const isTooMany = days.length > 0 && count > contractMaxEntries;
  return (
    <>
      <DialogTitle>Dupliquer : {title}</DialogTitle>
      <DialogDescription>
        Choisissez un ou plusieurs jours : chacun reprendra les informations de cette date.
        {startDate !== '' &&
          endDate !== '' &&
          startDate <= endDate &&
          ` Ils doivent être compris dans le contrat : ${formatPeriod(startDate, endDate)}.`}
        {entered.length > 0 && ' Un point signale les jours déjà saisis.'}
      </DialogDescription>
      <Calendar
        mode="multiple"
        fixedWeeks
        selected={days}
        onSelect={(chosen) => {
          setDays(chosen ?? []);
        }}
        startMonth={toLocalDate(first)}
        endMonth={toLocalDate(last)}
        defaultMonth={shownFirst === undefined ? new Date() : toLocalDate(shownFirst)}
        disabled={(day) => toCivilDate(day) < first || toCivilDate(day) > last}
        modifiers={{ entered: entered.map(toLocalDate) }}
        modifiersClassNames={{
          entered:
            '[&>button]:after:absolute [&>button]:after:bottom-1 [&>button]:after:size-1 [&>button]:after:rounded-full [&>button]:after:bg-current',
        }}
        labels={{
          labelDayButton: (day, { selected, entered: isEntered }) =>
            [formatDay(toCivilDate(day)), selected && 'sélectionné', isEntered && 'déjà saisi']
              .filter(Boolean)
              .join(', '),
        }}
      />
      {isTooMany && (
        <FormError>Un contrat contient au plus {String(contractMaxEntries)} dates.</FormError>
      )}
      <DialogFooter>
        <DialogClose render={<Button variant="outline" size="lg" />}>Annuler</DialogClose>
        <Button
          type="button"
          size="lg"
          disabled={days.length === 0 || isTooMany}
          onClick={() => {
            onDuplicate(days.map(toCivilDate).sort());
          }}
        >
          <PlusIcon />
          {days.length > 1 ? `Ajouter ${String(days.length)} dates` : 'Ajouter la date'}
        </Button>
      </DialogFooter>
    </>
  );
}
