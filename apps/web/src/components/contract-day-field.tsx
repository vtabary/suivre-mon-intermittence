import {
  annexeSchema,
  contractDateMax,
  contractDateMin,
  contractMaxEntries,
  type Annexe,
} from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { Hint } from '@/components/hint';
import { Calendar } from '@/components/ui/calendar';
import type { EntryDraft } from '@/lib/contract-draft';
import { formatDay, toCivilDate, toLocalDate } from '@/lib/date';
import { anniversaryOfRights, entitlementsQuery } from '@/lib/entitlements';
import { formatDate } from '@/lib/progress';

const selectedDayClasses: Record<Annexe, string> = {
  '10': '[&>button]:bg-annex10 [&>button]:text-white [&>button]:hover:bg-annex10/85 [&>button]:hover:text-white [&>button]:font-semibold',
  '8': '[&>button]:bg-annex8 [&>button]:text-white [&>button]:hover:bg-annex8/85 [&>button]:hover:text-white [&>button]:font-semibold',
  teaching:
    '[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary/85 [&>button]:hover:text-primary-foreground [&>button]:font-semibold',
  general:
    '[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary/85 [&>button]:hover:text-primary-foreground [&>button]:font-semibold',
};

const dotClass =
  '[&>button]:after:absolute [&>button]:after:bottom-1 [&>button]:after:left-1/2 [&>button]:after:size-1.5 [&>button]:after:-translate-x-1/2 [&>button]:after:rounded-full';
/** Dot under a day that another contract already has. */
const takenDayClasses: Record<Annexe, string> = {
  '10': `${dotClass} [&>button]:after:bg-annex10`,
  '8': `${dotClass} [&>button]:after:bg-annex8`,
  teaching: `${dotClass} [&>button]:after:bg-soft-foreground`,
  general: `${dotClass} [&>button]:after:bg-soft-foreground`,
};

/** Contract that already has a day. */
export interface TakenDay {
  annexe: Annexe;
  employer: string;
}

interface DayFieldProps {
  entries: EntryDraft[];
  annexe: Annexe;
  /** Month that is shown, as YYYY-MM. */
  month: string;
  onMonthChange: (month: string) => void;
  onToggle: (day: string) => void;
  /** Days of the other contracts, to mark them. */
  taken?: Map<string, TakenDay>;
}

/** Days of the contract, to choose in a calendar. */
export function DayField({
  entries,
  annexe,
  month,
  onMonthChange,
  onToggle,
  taken,
}: DayFieldProps) {
  const titleId = useId();
  const { data: entitlements } = useQuery(entitlementsQuery);
  const anniversary = anniversaryOfRights(entitlements?.[0]);
  const countOf = (day: string) => entries.filter(({ date }) => date === day).length;
  const isFull = entries.length >= contractMaxEntries;
  return (
    <div role="group" aria-labelledby={titleId} className="grid gap-2.5">
      <div>
        <h2 id={titleId} className="text-xl leading-tight font-bold">
          Jours travaillés
        </h2>
        <p className="text-sm text-muted-foreground">
          Touchez chaque jour concerné. Des heures sur plusieurs jours se notent au premier.
        </p>
      </div>
      <div className="grid gap-2 rounded-xl border bg-card p-3">
        <Calendar
          mode="multiple"
          fixedWeeks
          month={toLocalDate(`${month}-01`)}
          onMonthChange={(changed) => {
            onMonthChange(toCivilDate(changed).slice(0, 7));
          }}
          selected={entries.flatMap(({ date }) => (date === '' ? [] : [toLocalDate(date)]))}
          onSelect={(_, day) => {
            onToggle(toCivilDate(day));
          }}
          startMonth={toLocalDate(contractDateMin)}
          endMonth={toLocalDate(contractDateMax)}
          disabled={(day) => isFull && countOf(toCivilDate(day)) === 0}
          classNames={{ selected: selectedDayClasses[annexe] }}
          modifiers={{
            ...Object.fromEntries(
              annexeSchema.options.map((one) => [
                `taken-${one}`,
                (day: Date) => taken?.get(toCivilDate(day))?.annexe === one,
              ]),
            ),
            anniversary: (day) =>
              toCivilDate(day) === anniversary && countOf(toCivilDate(day)) === 0,
          }}
          modifiersClassNames={{
            ...Object.fromEntries(
              annexeSchema.options.map((one) => [`taken-${one}`, takenDayClasses[one]]),
            ),
            anniversary: '[&>button]:bg-warning [&>button]:text-warning-foreground',
          }}
          labels={{
            labelDayButton: (date) => {
              const day = toCivilDate(date);
              const count = countOf(day);
              const other = taken?.get(day);
              return [
                formatDay(day),
                count > 0 && 'sélectionné',
                count > 1 && `${String(count)} dates`,
                other && `déjà saisi : ${other.employer}`,
                day === anniversary && 'date anniversaire',
              ]
                .filter(Boolean)
                .join(', ');
            },
          }}
        />
        {anniversary !== undefined && (
          <p className="flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
            <span aria-hidden="true" className="size-3.5 rounded-sm bg-warning" />
            {formatDate(anniversary)} : date anniversaire
          </p>
        )}
      </div>
      {isFull && <Hint>Un contrat contient au plus {String(contractMaxEntries)} dates.</Hint>}
    </div>
  );
}
