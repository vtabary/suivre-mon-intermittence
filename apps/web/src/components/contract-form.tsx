import {
  annexeSchema,
  contractDateMax,
  contractDateMin,
  contractLabelMaxLength,
  contractRequestSchema,
  contractStatusSchema,
  type Annexe,
  type Contract,
  type ContractRequest,
  type Employer,
} from '@smi/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { SaveIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Outlet } from 'react-router';
import { DayField } from '@/components/contract-day-field';
import { EmployerField } from '@/components/contract-employer-field';
import { EntryList } from '@/components/contract-entry-list';
import { ContractSummary } from '@/components/contract-summary';
import { TermsFields } from '@/components/contract-terms-fields';
import { DateField } from '@/components/date-field';
import { ChoiceField, Field, FormError } from '@/components/form';
import { Hint } from '@/components/hint';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';
import {
  changeTerms,
  describeProblem,
  emptyTerms,
  extentOf,
  followDays,
  newEntry,
  readEntries,
  toCountedEntries,
  toggleDay,
  toRequestEntry,
  type EntryDraft,
} from '@/lib/contract-draft';
import {
  annexeHints,
  annexeLabels,
  contractsQuery,
  createContract,
  statusLabels,
  updateContract,
} from '@/lib/contracts';
import { today } from '@/lib/date';
import type { EmployerAdded } from '@/lib/employers';

interface ContractFormProps {
  employers: Employer[];
  /** All the contracts, to suggest the usual employers. */
  contracts: Contract[];
  /** Contract to change. Without it, the form creates one. */
  contract?: Contract;
  /** Annexe suggested for a new contract. */
  defaultAnnexe?: Annexe | undefined;
  /** Day suggested for a new contract. */
  defaultDate?: string | undefined;
  onClose: () => unknown;
  /** Shown after the fields. */
  children?: ReactNode;
}

export function ContractForm({
  employers,
  contracts,
  contract,
  defaultAnnexe = '10',
  defaultDate = '',
  onClose,
  children,
}: ContractFormProps) {
  const client = useQueryClient();
  const [saved] = useState(() =>
    contract
      ? readEntries(contract.entries)
      : {
          terms: emptyTerms,
          entries: defaultDate === '' ? [] : [newEntry(defaultDate, emptyTerms)],
        },
  );
  const [draft, setDraft] = useState(() => ({
    employerId: contract?.employerId ?? '',
    label: contract?.label ?? '',
    annexe: contract?.annexe ?? defaultAnnexe,
    status: contract?.status ?? 'signed',
    startDate: contract?.startDate ?? defaultDate,
    endDate: contract?.endDate ?? defaultDate,
  }));
  const [terms, setTerms] = useState(saved.terms);
  const [entries, setEntries] = useState(saved.entries);
  const [month, setMonth] = useState(() => (draft.startDate || today()).slice(0, 7));
  const [problem, setProblem] = useState<string>();
  const { mutate, isPending, error } = useMutation({
    mutationFn: (body: ContractRequest) =>
      contract ? updateContract(contract.id, body) : createContract(body),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: contractsQuery.queryKey });
      await onClose();
    },
  });

  const change = (changes: Partial<typeof draft>) => {
    setDraft((current) => ({ ...current, ...changes }));
  };
  const changeEntries = (changed: EntryDraft[]) => {
    setEntries(changed);
    change(followDays(draft, entries, changed));
  };
  const [firstDay, lastDay] = extentOf(entries);

  const form = (
    <form
      className="flex flex-col gap-8 max-xl:min-h-[calc(100dvh-6rem)] xl:grid xl:grid-cols-[minmax(0,1fr)_19rem] xl:items-start xl:gap-10"
      aria-label={contract ? 'Modifier le contrat' : 'Ajouter un contrat'}
      onSubmit={(event) => {
        event.preventDefault();
        const request = contractRequestSchema.safeParse({
          ...draft,
          entries: entries.map((entry) => toRequestEntry(draft.annexe, entry)),
        });
        setProblem(request.error && describeProblem(request.error.issues[0]?.path ?? [], entries));
        if (request.success) mutate(request.data);
      }}
    >
      <div className="@container grid min-w-0 gap-8">
        <div className="grid gap-5">
          <EmployerField
            employers={employers}
            contracts={contracts}
            value={draft.employerId}
            onChange={(employerId) => {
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
          <ChoiceField
            label="Annexe"
            value={draft.annexe}
            hint={annexeHints[draft.annexe]}
            options={annexeSchema.options.map((annexe) => [annexe, annexeLabels[annexe]])}
            onValueChange={(annexe) => {
              change({ annexe: annexeSchema.parse(annexe) });
            }}
          />
        </div>
        <div className="grid items-start gap-8 @2xl:grid-cols-2">
          <section className="grid gap-5">
            <DayField
              entries={entries}
              annexe={draft.annexe}
              month={month}
              onMonthChange={setMonth}
              onToggle={(day) => {
                changeEntries(toggleDay(entries, day, terms, saved.entries));
              }}
            />
            <div className="grid gap-2">
              <div className="grid items-start gap-5 @sm:grid-cols-2">
                <DateField
                  label="Début du contrat"
                  min={contractDateMin}
                  max={firstDay || contractDateMax}
                  value={draft.startDate}
                  onChange={(startDate) => {
                    change({ startDate });
                    if (firstDay === '' && startDate !== '') setMonth(startDate.slice(0, 7));
                  }}
                />
                <DateField
                  label="Fin du contrat"
                  min={lastDay || draft.startDate || contractDateMin}
                  max={contractDateMax}
                  value={draft.endDate}
                  onChange={(endDate) => {
                    change({ endDate });
                  }}
                />
              </div>
              <Hint>
                Suivent le premier et le dernier jour travaillé. À changer si le contrat dure plus
                longtemps.
              </Hint>
            </div>
          </section>
          <section className="grid gap-5">
            <h2 className="text-xl leading-tight font-bold">Pour chaque date</h2>
            <TermsFields
              annexe={draft.annexe}
              terms={terms}
              // Dates that are all set apart leave nothing to these fields.
              isUsed={entries.length === 0 || entries.some(({ isApart }) => !isApart)}
              onChange={(changes) => {
                const changed = { ...terms, ...changes };
                setTerms(changed);
                setEntries(changeTerms(entries, changed));
              }}
            />
            {entries.length > 0 && (
              <EntryList
                entries={entries}
                annexe={draft.annexe}
                terms={terms}
                onChange={changeEntries}
              />
            )}
            <ChoiceField
              label="Statut"
              value={draft.status}
              options={contractStatusSchema.options
                .toReversed()
                .map((status) => [status, statusLabels[status]])}
              onValueChange={(status) => {
                change({ status: contractStatusSchema.parse(status) });
              }}
            />
          </section>
        </div>
        {children}
      </div>
      <ContractSummary
        contract={{
          ...draft,
          id: contract?.id ?? '',
          createdAt: contract?.createdAt ?? '',
          paidOn: contract?.paidOn ?? null,
          entries: toCountedEntries(draft.annexe, entries),
        }}
      >
        {(problem !== undefined || error) && (
          <div className="rounded-md bg-card p-3">
            <FormError>{problem ?? describeError(error)}</FormError>
          </div>
        )}
        <div className="grid gap-2">
          <Button
            type="submit"
            className="h-12 bg-panel-accent font-semibold text-panel-accent-foreground hover:bg-panel-accent/90 focus-visible:ring-white"
            disabled={isPending}
          >
            <SaveIcon />
            Enregistrer le contrat
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="h-11 text-white hover:bg-white/10 hover:text-white focus-visible:ring-white max-md:hidden dark:hover:bg-white/10"
            onClick={() => void onClose()}
          >
            Annuler
          </Button>
        </div>
      </ContractSummary>
    </form>
  );
  return (
    <>
      {form}
      {/* A new employer has a form of its own, which cannot be inside this one. */}
      <Outlet
        context={
          ((employerId) => {
            change({ employerId });
          }) satisfies EmployerAdded
        }
      />
    </>
  );
}
