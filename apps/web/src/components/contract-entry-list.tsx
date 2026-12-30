import { contractDateMax, contractDateMin, contractMaxEntries, type Annexe } from '@smi/schemas';
import { CopyPlusIcon, Trash2Icon } from 'lucide-react';
import { useId, useState } from 'react';
import { ActionsMenu } from '@/components/actions-menu';
import { TermsFields } from '@/components/contract-terms-fields';
import { DateField } from '@/components/date-field';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import {
  newEntry,
  termsOf,
  toCountedEntries,
  type EntryDraft,
  type Terms,
} from '@/lib/contract-draft';
import { summarize } from '@/lib/contracts';
import { formatDate } from '@/lib/progress';

interface EntryListProps {
  entries: EntryDraft[];
  annexe: Annexe;
  /** Terms of the dates that are not set apart. */
  terms: Terms;
  onChange: (entries: EntryDraft[]) => void;
}

/** Dates one by one, for those that differ from the others. */
export function EntryList({ entries, annexe, terms, onChange }: EntryListProps) {
  const id = useId();
  const [open, setOpen] = useState(() => entries.some(({ isApart }) => isApart));
  return (
    <div className="grid gap-3">
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="justify-self-start"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen(!open);
        }}
      >
        Régler une date à part
      </Button>
      <ul id={id} hidden={!open} aria-label="Dates du contrat" className="divide-y border-y">
        {entries.map((entry) => (
          <EntryItem
            key={entry.key}
            entry={entry}
            annexe={annexe}
            isFull={entries.length >= contractMaxEntries}
            onChange={(changes) => {
              onChange(entries.map((one) => (one === entry ? { ...one, ...changes } : one)));
            }}
            onApartChange={(isApart) => {
              onChange(
                entries.map((one) =>
                  one === entry ? { ...one, ...(isApart ? {} : terms), isApart } : one,
                ),
              );
            }}
            onDuplicate={() => {
              onChange(
                entries.flatMap((one) =>
                  one === entry
                    ? [one, newEntry(entry.date, termsOf(entry), entry.isApart)]
                    : [one],
                ),
              );
            }}
            onRemove={() => {
              onChange(entries.filter((one) => one !== entry));
            }}
          />
        ))}
      </ul>
    </div>
  );
}

interface EntryItemProps {
  entry: EntryDraft;
  annexe: Annexe;
  isFull: boolean;
  onChange: (changes: Partial<EntryDraft>) => void;
  onApartChange: (isApart: boolean) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

function EntryItem({
  entry,
  annexe,
  isFull,
  onChange,
  onApartChange,
  onDuplicate,
  onRemove,
}: EntryItemProps) {
  const name = entry.date === '' ? 'Date à compléter' : formatDate(entry.date);
  return (
    <li className="grid gap-4 py-2">
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <p className="text-[0.9375rem] font-medium">{name}</p>
          <p className="text-sm text-muted-foreground">
            {summarize(toCountedEntries(annexe, [entry]))}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          aria-label={`${entry.isApart ? 'Comme les autres' : 'Régler à part'} : ${name}`}
          onClick={() => {
            onApartChange(!entry.isApart);
          }}
        >
          {entry.isApart ? 'Comme les autres' : 'Régler à part'}
        </Button>
        <ActionsMenu label={`Actions sur la date : ${name}`}>
          <DropdownMenuItem disabled={isFull || entry.date === ''} onClick={onDuplicate}>
            <CopyPlusIcon />
            Dupliquer sur le même jour
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={onRemove}>
            <Trash2Icon />
            Retirer
          </DropdownMenuItem>
        </ActionsMenu>
      </div>
      {entry.isApart && (
        <fieldset className="grid min-w-0 gap-5 rounded-lg border bg-card p-4">
          <legend className="sr-only">{name}</legend>
          <DateField
            label="Date"
            min={contractDateMin}
            max={contractDateMax}
            value={entry.date}
            onChange={(date) => {
              onChange({ date });
            }}
          />
          <TermsFields annexe={annexe} terms={entry} onChange={onChange} />
        </fieldset>
      )}
    </li>
  );
}
