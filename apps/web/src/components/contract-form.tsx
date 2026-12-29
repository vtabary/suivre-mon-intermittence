import {
  annexeSchema,
  contractDateMax,
  contractDateMin,
  contractLabelMaxLength,
  contractMaxEntries,
  contractRequestSchema,
  contractStatusSchema,
  type Annexe,
  type Contract,
  type ContractRequest,
  type Employer,
  type WorkEntry,
} from '@smi/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PlusIcon, SaveIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { DateField } from '@/components/date-field';
import { DuplicationButton } from '@/components/duplication-button';
import { Field, FormError, SelectField, SwitchField } from '@/components/form';
import type { Close } from '@/components/form-drawer';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';
import {
  annexeHints,
  annexeLabels,
  contractsQuery,
  createContract,
  statusLabels,
  updateContract,
} from '@/lib/contracts';
import { formatDecimal, parseDecimal } from '@/lib/number';

/** Entry as it is typed. */
interface EntryDraft {
  /** Identifies the entry on the screen, even before it is saved. */
  key: string;
  id?: string;
  date: string;
  basis: WorkEntry['basis'];
  hours: string;
  rehearsal: boolean;
  gross: string;
}

const newEntry = (date = ''): EntryDraft => ({
  key: String(Math.random()),
  date,
  basis: 'day',
  hours: '',
  rehearsal: false,
  gross: '',
});

/** New entry with the same information on another day. */
const copyTo = (date: string, { basis, hours, rehearsal, gross }: EntryDraft): EntryDraft => ({
  ...newEntry(date),
  basis,
  hours,
  rehearsal,
  gross,
});

const toDraft = ({ id, hours, grossCents, ...entry }: WorkEntry): EntryDraft => ({
  ...entry,
  key: id,
  id,
  hours: hours === null ? '' : formatDecimal(hours),
  gross: grossCents === null ? '' : formatDecimal(grossCents / 100),
});

/** Only annexe 10 knows the cachets paid by the day. */
const basisOf = (annexe: Annexe, entry: EntryDraft) => (annexe === '10' ? entry.basis : 'hours');

function toRequestEntry(annexe: Annexe, entry: EntryDraft): ContractRequest['entries'][number] {
  const basis = basisOf(annexe, entry);
  return {
    ...(entry.id !== undefined && { id: entry.id }),
    date: entry.date,
    basis,
    hours: basis === 'day' ? null : parseDecimal(entry.hours),
    rehearsal: annexe === '10' && entry.rehearsal,
    grossCents: entry.gross.trim() === '' ? null : Math.round(parseDecimal(entry.gross) * 100),
  };
}

const problems = new Map<PropertyKey | undefined, string>([
  ['endDate', 'La fin du contrat doit suivre son début.'],
  ['date', 'la date doit être comprise dans le contrat.'],
  [
    'hours',
    'le nombre d’heures n’est pas valable. Écrivez par exemple 7,5, sans dépasser 24 heures par jour jusqu’à la fin du contrat.',
  ],
  ['grossCents', 'le montant brut n’est pas valable. Écrivez par exemple 150,50.'],
]);

/** Explains the first problem of a contract, and names the entry that it concerns. */
function describeProblem(path: PropertyKey[]): string {
  const problem = problems.get(path.at(-1));
  if (problem === undefined) return 'Certaines informations sont incorrectes.';
  return typeof path[1] === 'number' ? `Date ${String(path[1] + 1)} : ${problem}` : problem;
}

interface ContractFormProps {
  employers: Employer[];
  /** Contract to change. Without it, the form creates one. */
  contract?: Contract;
  /** Annexe suggested for a new contract. */
  defaultAnnexe?: Annexe | undefined;
  /** Day suggested for a new contract. */
  defaultDate?: string | undefined;
  onClose: Close;
}

export function ContractForm({
  employers,
  contract,
  defaultAnnexe = '10',
  defaultDate = '',
  onClose,
}: ContractFormProps) {
  const client = useQueryClient();
  const [draft, setDraft] = useState(() => ({
    employerId: contract?.employerId ?? '',
    label: contract?.label ?? '',
    annexe: contract?.annexe ?? defaultAnnexe,
    status: contract?.status ?? 'signed',
    startDate: contract?.startDate ?? defaultDate,
    endDate: contract?.endDate ?? defaultDate,
  }));
  const [entries, setEntries] = useState(
    () => contract?.entries.map(toDraft) ?? [newEntry(defaultDate)],
  );
  const [addedKey, setAddedKey] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const { mutate, isPending, error } = useMutation({
    mutationFn: (body: ContractRequest) =>
      contract ? updateContract(contract.id, body) : createContract(body),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: contractsQuery.queryKey });
      await onClose();
    },
  });

  // An end before the start is reported on its field, and bounds nothing until it is corrected.
  const usableEndDate = draft.endDate < draft.startDate ? '' : draft.endDate;

  const change = (changes: Partial<typeof draft>) => {
    setDraft({ ...draft, ...changes });
  };
  /** Most contracts last one day: what was on the first day follows it. */
  const changeStart = (startDate: string) => {
    const follow = (date: string) => (date === draft.startDate ? startDate : date);
    change({ startDate, endDate: follow(draft.endDate) });
    setEntries(entries.map((entry) => ({ ...entry, date: follow(entry.date) })));
  };
  /** Adds copies of an entry just after it. Without a date, it takes the first one itself. */
  const duplicate = (entry: EntryDraft, dates: string[]) => {
    const [first = '', ...others] = dates;
    const group =
      entry.date === ''
        ? [{ ...entry, date: first }, ...others.map((date) => copyTo(date, entry))]
        : [entry, ...dates.map((date) => copyTo(date, entry))];
    const changed = entries.flatMap((one) => (one === entry ? group : [one]));
    setEntries(changed);
    // The bounds that are still unknown follow the dates.
    const known = changed.flatMap(({ date }) => (date === '' ? [] : [date])).sort();
    change({
      startDate: draft.startDate || (known[0] ?? ''),
      endDate: draft.endDate || (known.at(-1) ?? ''),
    });
  };

  return (
    <form
      className="grid max-w-md gap-5"
      aria-label={contract ? 'Modifier le contrat' : 'Ajouter un contrat'}
      onSubmit={(event) => {
        event.preventDefault();
        const request = contractRequestSchema.safeParse({
          ...draft,
          entries: entries.map((entry) => toRequestEntry(draft.annexe, entry)),
        });
        setProblem(request.error && describeProblem(request.error.issues[0]?.path ?? []));
        if (request.success) mutate(request.data);
      }}
    >
      <SelectField
        label="Employeur"
        value={draft.employerId}
        placeholder="Choisir…"
        options={employers.map(({ id, name }) => [id, name])}
        onValueChange={(employerId) => {
          change({ employerId });
        }}
      />
      <Field
        label="Libellé (facultatif)"
        required={false}
        maxLength={contractLabelMaxLength}
        autoComplete="off"
        value={draft.label}
        hint="Pour reconnaître le contrat, par exemple le titre du spectacle."
        onChange={(event) => {
          change({ label: event.target.value });
        }}
      />
      <SelectField
        label="Annexe"
        value={draft.annexe}
        hint={annexeHints[draft.annexe]}
        options={annexeSchema.options.map((annexe) => [annexe, annexeLabels[annexe]])}
        onValueChange={(annexe) => {
          change({ annexe: annexeSchema.parse(annexe) });
        }}
      />
      <SelectField
        label="Statut"
        value={draft.status}
        options={contractStatusSchema.options.map((status) => [status, statusLabels[status]])}
        onValueChange={(status) => {
          change({ status: contractStatusSchema.parse(status) });
        }}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <DateField
          label="Début du contrat"
          min={contractDateMin}
          max={contractDateMax}
          value={draft.startDate}
          onChange={(date) => {
            changeStart(date);
          }}
        />
        <DateField
          label="Fin du contrat"
          min={draft.startDate || contractDateMin}
          max={contractDateMax}
          value={draft.endDate}
          onChange={(date) => {
            change({ endDate: date });
          }}
        />
      </div>
      {entries.map((entry, index) => (
        <EntryFields
          key={entry.key}
          entry={entry}
          title={`Date ${String(index + 1)}`}
          annexe={draft.annexe}
          startDate={draft.startDate}
          endDate={usableEndDate}
          enteredDates={entries.map(({ date }) => date)}
          autoFocus={entry.key === addedKey}
          onChange={(changes) => {
            setEntries(entries.map((one) => (one === entry ? { ...one, ...changes } : one)));
          }}
          onDuplicate={(dates) => {
            duplicate(entry, dates);
          }}
          onRemove={
            entries.length > 1
              ? () => {
                  setEntries(entries.filter((one) => one !== entry));
                }
              : undefined
          }
        />
      ))}
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="justify-self-start"
        disabled={entries.length >= contractMaxEntries}
        onClick={() => {
          const added = newEntry();
          setEntries([...entries, added]);
          setAddedKey(added.key);
        }}
      >
        <PlusIcon />
        Ajouter une date
      </Button>
      {problem !== undefined && <FormError>{problem}</FormError>}
      {problem === undefined && error && <FormError>{describeError(error)}</FormError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={isPending}>
          <SaveIcon />
          Enregistrer le contrat
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={() => void onClose()}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

interface EntryFieldsProps {
  entry: EntryDraft;
  title: string;
  annexe: Annexe;
  /** Bounds of the contract, in order. Empty while they are unknown. */
  startDate: string;
  endDate: string;
  /** Dates of all the entries of the contract. */
  enteredDates: string[];
  autoFocus: boolean;
  onChange: (changes: Partial<EntryDraft>) => void;
  onDuplicate: (dates: string[]) => void;
  onRemove: (() => void) | undefined;
}

function EntryFields({
  entry,
  title,
  annexe,
  startDate,
  endDate,
  enteredDates,
  autoFocus,
  onChange,
  onDuplicate,
  onRemove,
}: EntryFieldsProps) {
  return (
    <fieldset className="grid min-w-0 gap-5 rounded-lg border p-4">
      <legend className="px-1 font-medium">{title}</legend>
      <DateField
        label="Date"
        autoFocus={autoFocus}
        min={startDate || contractDateMin}
        max={endDate || contractDateMax}
        value={entry.date}
        onChange={(date) => {
          onChange({ date });
        }}
      />
      {annexe === '10' && (
        <SelectField
          label="Déclaration"
          value={entry.basis}
          options={[
            ['day', 'Cachet (forfait de 12 h)'],
            ['hours', 'Nombre d’heures'],
          ]}
          onValueChange={(basis) => {
            onChange({ basis: basis === 'day' ? 'day' : 'hours' });
          }}
        />
      )}
      {basisOf(annexe, entry) === 'hours' && (
        <Field
          label="Heures"
          inputMode="decimal"
          autoComplete="off"
          value={entry.hours}
          hint="Celles déclarées par l’employeur, par exemple 7,5 pour 7 h 30."
          onChange={(event) => {
            onChange({ hours: event.target.value });
          }}
        />
      )}
      <Field
        label="Brut en euros (facultatif)"
        required={false}
        inputMode="decimal"
        autoComplete="off"
        value={entry.gross}
        hint="Avant l’abattement pour frais professionnels."
        onChange={(event) => {
          onChange({ gross: event.target.value });
        }}
      />
      {annexe === '10' && (
        <SwitchField
          label="Répétition"
          hint="Plutôt qu’une représentation. Compte de la même façon, sans limite propre aux répétitions."
          checked={entry.rehearsal}
          onCheckedChange={(rehearsal) => {
            onChange({ rehearsal });
          }}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <DuplicationButton
          title={title}
          date={entry.date}
          startDate={startDate}
          endDate={endDate}
          enteredDates={enteredDates}
          onDuplicate={onDuplicate}
        />
        {onRemove && (
          <Button
            type="button"
            variant="destructive"
            size="lg"
            aria-label={`Retirer : ${title}`}
            onClick={onRemove}
          >
            <Trash2Icon />
            Retirer
          </Button>
        )}
      </div>
    </fieldset>
  );
}
