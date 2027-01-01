import { REFERENCE_PERIOD_DAYS } from '@smi/rules';
import type { Employer, ImportedContract } from '@smi/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { DayField } from '@/components/contract-day-field';
import { ChoiceField, Field } from '@/components/form';
import { Hint } from '@/components/hint';
import { OnboardingContractList } from '@/components/onboarding-contract-list';
import { annexeOptions } from '@/components/onboarding-right';
import { OnboardingStep } from '@/components/onboarding-step';
import { Button } from '@/components/ui/button';
import { basisOf } from '@/lib/contract-draft';
import { annexeHints, contractsQuery, importContracts, lastAnnexe } from '@/lib/contracts';
import { employersQuery, sortByUse } from '@/lib/employers';
import type { OnboardingFlow } from '@/lib/onboarding';
import {
  describeDays,
  entriesOf,
  findEmployer,
  newQuickContract,
  readQuickContract,
  toCountedContract,
  toggle,
  type QuickContract,
} from '@/lib/onboarding-contract';
import { countedFrom } from '@/lib/onboarding-right';
import { formatDate } from '@/lib/progress';

/** Employers that are offered as buttons. */
const shownEmployers = 4;

interface ContractsStepProps {
  flow: OnboardingFlow;
  employers: Employer[];
}

/** Third step: the contracts that count, with the least to type. */
export function ContractsStep({ flow, employers }: ContractsStepProps) {
  const client = useQueryClient();
  const {
    onboarding: { trade },
    data: { contracts, latest, progressWith, today },
  } = flow;
  const [contract, setContract] = useState(() => {
    const last = lastAnnexe(contracts);
    return newQuickContract(last === '8' || (last === undefined && trade === '8') ? '8' : '10');
  });
  const [month, setMonth] = useState(today.slice(0, 7));
  const [problem, setProblem] = useState<string>();
  const { mutate, isPending, error } = useMutation({
    mutationFn: async ({ request, isLast }: { request?: ImportedContract; isLast: boolean }) => {
      if (request) {
        await importContracts({ contracts: [request] });
        // The same employer and hours are kept for the next contract.
        setContract((current) => ({ ...current, days: [] }));
        await Promise.all([
          client.invalidateQueries({ queryKey: contractsQuery.queryKey }),
          client.invalidateQueries({ queryKey: employersQuery.queryKey }),
        ]);
      }
      if (isLast) await flow.goOn('contracts');
    },
  });
  const change = (changes: Partial<QuickContract>) => {
    setContract({ ...contract, ...changes });
    setProblem(undefined);
  };
  /** Adds the contract that is typed, then stays or goes on. */
  const add = (isLast: boolean) => {
    const { request, problem: found } = readQuickContract(contract, employers);
    setProblem(found);
    if (request) mutate({ request, isLast });
  };

  const { annexe, terms, days } = contract;
  const names = new Map(employers.map(({ id, name }) => [id, name]));
  const taken = new Map(
    contracts.flatMap(({ annexe, employerId, entries }) =>
      entries.map(
        ({ date }) =>
          [date, { annexe, employer: names.get(employerId) ?? 'Employeur inconnu' }] as const,
      ),
    ),
  );
  const counted = toCountedContract(contract, employers);
  const hasCurrentRight =
    latest !== undefined && latest.annexe !== 'general' && latest.anniversaryDate >= today;
  return (
    <OnboardingStep
      step="contracts"
      flow={flow}
      title={`Vos contrats depuis le ${formatDate(countedFrom(latest, today))}`}
      intro="Ajoutez vos contrats passés et à venir. L’employeur, les jours et les heures suffisent : le brut et la signature se complètent plus tard."
      {...(counted && { progress: progressWith([...contracts, counted]) })}
      isPending={isPending}
      problem={problem}
      error={error}
      onSubmit={() => {
        if (days.length > 0) add(true);
        else mutate({ isLast: true });
      }}
      onSkip={() => {
        mutate({ isLast: true });
      }}
    >
      {!hasCurrentRight && (
        <Hint className="-mt-4">
          Si votre dernier contrat est terminé depuis un moment, ajoutez aussi ceux des{' '}
          {REFERENCE_PERIOD_DAYS} jours avant sa fin : les heures sont cherchées à partir de là.
        </Hint>
      )}
      <section
        aria-label="Nouveau contrat"
        className="grid gap-x-9 gap-y-7 xl:grid-cols-2 [&>*]:min-w-0"
      >
        <div className="grid content-start gap-5">
          <div className="grid gap-2">
            <Field
              label="Employeur"
              autoComplete="organization"
              required={false}
              value={contract.employer}
              onChange={(event) => {
                change({ employer: event.target.value });
              }}
            />
            {employers.length > 0 && (
              <div
                role="group"
                aria-label="Employeurs déjà saisis"
                className="flex flex-wrap gap-1.5"
              >
                {sortByUse(employers, contracts)
                  .slice(0, shownEmployers)
                  .map(({ id, name }) => (
                    <Button
                      key={id}
                      type="button"
                      variant="outline"
                      aria-pressed={findEmployer(employers, contract.employer)?.id === id}
                      className="h-auto min-h-11 max-w-full px-3 font-normal whitespace-normal aria-pressed:border-primary aria-pressed:bg-secondary"
                      onClick={() => {
                        change({ employer: name });
                      }}
                    >
                      {name}
                    </Button>
                  ))}
              </div>
            )}
          </div>
          <ChoiceField
            label="Annexe"
            options={annexeOptions}
            value={annexe}
            hint={annexeHints[annexe]}
            onValueChange={(value) => {
              change({ annexe: value === '8' ? '8' : '10' });
            }}
          />
          {annexe === '10' && (
            <ChoiceField
              label="Déclaration"
              options={[
                ['day', 'Cachet de 12 h'],
                ['hours', 'Nombre d’heures'],
              ]}
              value={terms.basis}
              onValueChange={(basis) => {
                change({ terms: { ...terms, basis: basis === 'day' ? 'day' : 'hours' } });
              }}
            />
          )}
          {basisOf(annexe, terms) === 'hours' && (
            <Field
              label="Heures par jour"
              hint="Celles déclarées par l’employeur, par exemple 7,5 pour 7 h 30."
              inputMode="decimal"
              autoComplete="off"
              required={false}
              value={terms.hours}
              onChange={(event) => {
                change({ terms: { ...terms, hours: event.target.value } });
              }}
            />
          )}
        </div>
        <div className="grid content-start gap-3.5">
          <DayField
            entries={entriesOf(contract)}
            annexe={annexe}
            month={month}
            taken={taken}
            onMonthChange={setMonth}
            onToggle={(day) => {
              change({ days: toggle(days, day) });
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
            <p role="status" className="font-semibold">
              {describeDays(contract)}
            </p>
            <Button
              type="button"
              variant="outline"
              className="h-11.5 border-primary px-4.5 text-[0.9375rem] font-semibold text-primary"
              disabled={isPending || days.length === 0}
              onClick={() => {
                add(false);
              }}
            >
              <PlusIcon />
              Ajouter ce contrat
            </Button>
          </div>
          <Hint>
            Les jours choisis forment un seul contrat, du premier au dernier : ajoutez-en un par
            contrat signé. Il est enregistré comme signé. Le statut, l’enseignement et le régime
            général se saisissent ensuite, depuis la page « Contrats ».
          </Hint>
        </div>
      </section>
      {contracts.length > 0 && (
        <OnboardingContractList contracts={contracts} names={names} today={today} />
      )}
    </OnboardingStep>
  );
}
