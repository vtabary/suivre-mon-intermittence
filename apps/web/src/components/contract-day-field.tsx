import { contractDateMax, contractDateMin, contractMaxEntries, type Annexe } from '@smi/schemas';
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

interface DayFieldProps {
  entries: EntryDraft[];
  annexe: Annexe;
  /** Month that is shown, as YYYY-MM. */
  month: string;
  onMonthChange: (month: string) => void;
  onToggle: (day: string) => void;
}

/** Days of the contract, to choose in a calendar. */
export function DayField({ entries, annexe, month, onMonthChange, onToggle }: DayFieldProps) {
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
            anniversary: (day) =>
              toCivilDate(day) === anniversary && countOf(toCivilDate(day)) === 0,
          }}
          modifiersClassNames={{
            anniversary: '[&>button]:bg-warning [&>button]:text-warning-foreground',
          }}
          labels={{
            labelDayButton: (date) => {
              const day = toCivilDate(date);
              const count = countOf(day);
              return [
                formatDay(day),
                count > 0 && 'sélectionné',
                count > 1 && `${String(count)} dates`,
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
