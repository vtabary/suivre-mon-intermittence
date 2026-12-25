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
import { useState } from 'react';
import { DuplicationButton } from '@/components/duplication-button';
import { Field, FormError, SelectField, SwitchField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';
import {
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
  daysWorked: string;
  rehearsal: boolean;
  gross: string;
}

const newEntry = (): EntryDraft => ({
  key: String(Math.random()),
  date: '',
  basis: 'day',
  hours: '',
  daysWorked: '1',
  rehearsal: false,
  gross: '',
});

/** New entry with the same information on another day. */
const copyTo = (
  date: string,
  { basis, hours, daysWorked, rehearsal, gross }: EntryDraft,
): EntryDraft => ({ ...newEntry(), date, basis, hours, daysWorked, rehearsal, gross });

const toDraft = ({ id, hours, daysWorked, grossCents, ...entry }: WorkEntry): EntryDraft => ({
  ...entry,
  key: id,
  id,
  hours: hours === null ? '' : formatDecimal(hours),
  daysWorked: String(daysWorked),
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
    daysWorked: basis === 'day' ? 1 : Number(entry.daysWorked),
    rehearsal: annexe === '10' && entry.rehearsal,
    grossCents: entry.gross.trim() === '' ? null : Math.round(parseDecimal(entry.gross) * 100),
  };
}

const problems = new Map<PropertyKey | undefined, string>([
  ['endDate', 'La fin du contrat doit suivre son début.'],
  ['date', 'la date doit être comprise dans le contrat.'],
  [
    'hours',
    'le nombre d’heures n’est pas valable. Écrivez par exemple 7,5, sans dépasser 24 heures par jour travaillé.',
  ],
  ['daysWorked', 'les jours travaillés dépassent la fin du contrat.'],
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
  onSaved: () => void;
}

export function ContractForm({
  employers,
  contract,
  defaultAnnexe = '10',
  onSaved,
}: ContractFormProps) {
  const client = useQueryClient();
  const [draft, setDraft] = useState(() => ({
    employerId: contract?.employerId ?? '',
    label: contract?.label ?? '',
    annexe: contract?.annexe ?? defaultAnnexe,
    status: contract?.status ?? 'confirmed',
    startDate: contract?.startDate ?? '',
    endDate: contract?.endDate ?? '',
  }));
  const [entries, setEntries] = useState(() => contract?.entries.map(toDraft) ?? [newEntry()]);
  const [addedKey, setAddedKey] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const { mutate, isPending, error } = useMutation({
    mutationFn: (body: ContractRequest) =>
      contract ? updateContract(contract.id, body) : createContract(body),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: contractsQuery.queryKey });
      onSaved();
    },
  });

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
        options={[
          ['', 'Choisir…'],
          ...employers.map(({ id, name }): [string, string] => [id, name]),
        ]}
        onChange={(event) => {
          change({ employerId: event.target.value });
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
        options={annexeSchema.options.map((annexe) => [annexe, annexeLabels[annexe]])}
        onChange={(event) => {
          change({ annexe: annexeSchema.parse(event.target.value) });
        }}
      />
      <SelectField
        label="Statut"
        value={draft.status}
        options={contractStatusSchema.options.map((status) => [status, statusLabels[status]])}
        onChange={(event) => {
          change({ status: contractStatusSchema.parse(event.target.value) });
        }}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Début du contrat"
          type="date"
          min={contractDateMin}
          max={contractDateMax}
          value={draft.startDate}
          onChange={(event) => {
            changeStart(event.target.value);
          }}
        />
        <Field
          label="Fin du contrat"
          type="date"
          min={draft.startDate || contractDateMin}
          max={contractDateMax}
          value={draft.endDate}
          onChange={(event) => {
            change({ endDate: event.target.value });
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
          endDate={draft.endDate}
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
        Ajouter une date
      </Button>
      {problem !== undefined && <FormError>{problem}</FormError>}
      {problem === undefined && error && <FormError>{describeError(error)}</FormError>}
      <Button type="submit" size="lg" className="justify-self-start" disabled={isPending}>
        Enregistrer le contrat
      </Button>
    </form>
  );
}

interface EntryFieldsProps {
  entry: EntryDraft;
  title: string;
  annexe: Annexe;
  /** Bounds of the contract. Empty while they are unknown. */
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
      <Field
        label="Date"
        type="date"
        autoFocus={autoFocus}
        min={startDate || contractDateMin}
        max={endDate || contractDateMax}
        value={entry.date}
        onChange={(event) => {
          onChange({ date: event.target.value });
        }}
      />
      {annexe === '10' && (
        <SelectField
          label="Déclaration"
          value={entry.basis}
          options={[
            ['day', 'Cachet à la journée'],
            ['hours', 'Nombre d’heures'],
          ]}
          onChange={(event) => {
            onChange({ basis: event.target.value === 'day' ? 'day' : 'hours' });
          }}
        />
      )}
      {basisOf(annexe, entry) === 'hours' && (
        <>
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
          <Field
            label="Jours travaillés"
            type="number"
            inputMode="numeric"
            min={1}
            value={entry.daysWorked}
            hint="Plus de 1 si ces heures couvrent plusieurs jours à partir de cette date."
            onChange={(event) => {
              onChange({ daysWorked: event.target.value });
            }}
          />
        </>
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
          hint="Plutôt qu’une représentation."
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
            variant="outline"
            size="lg"
            aria-label={`Retirer : ${title}`}
            onClick={onRemove}
          >
            Retirer
          </Button>
        )}
      </div>
    </fieldset>
  );
}
