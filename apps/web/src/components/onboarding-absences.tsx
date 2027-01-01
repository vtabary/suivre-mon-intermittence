import { DateField } from '@/components/date-field';
import { ChoiceField, Field, FormError } from '@/components/form';
import { Hint } from '@/components/hint';
import { OnboardingStep } from '@/components/onboarding-step';
import {
  createCreditedPeriod,
  creditedPeriodsQuery,
  deleteCreditedPeriod,
  periodKindHints,
  updateCreditedPeriod,
} from '@/lib/credited-periods';
import type { OnboardingFlow } from '@/lib/onboarding';
import {
  kindOf,
  parentalKinds,
  periodCards,
  readCard,
  type PeriodCard,
  type PeriodDraft,
  type PeriodDrafts,
} from '@/lib/onboarding-periods';
import { countedFrom } from '@/lib/onboarding-right';
import { formatDate } from '@/lib/progress';
import { REQUIRED_HOURS } from '@smi/rules';
import {
  contractDateMax,
  contractDateMin,
  type CreditedPeriod,
  type CreditedPeriodRequest,
} from '@smi/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cn } from 'cn';
import { useState } from 'react';

const cardTexts: Record<PeriodCard, { label: string; hint: string }> = {
  sickness: {
    label: 'Arrêt maladie',
    hint: 'Entre deux contrats, il allonge d’autant la période étudiée.',
  },
  parental: {
    label: 'Congé maternité, paternité ou adoption',
    hint: 'Indiquez la nature et les dates du congé.',
  },
  workAccident: { label: 'Accident du travail', hint: 'Indiquez les dates de l’arrêt.' },
  training: {
    label: 'Formation professionnelle',
    hint: `Ses heures peuvent compter dans vos ${String(REQUIRED_HOURS)} h.`,
  },
};

interface AbsencesStepProps {
  flow: OnboardingFlow;
  drafts: PeriodDrafts;
  onChange: (card: PeriodCard, changes: Partial<PeriodDraft>) => void;
}

/** Last step: what counts without being work. */
export function AbsencesStep({ flow, drafts, onChange }: AbsencesStepProps) {
  const client = useQueryClient();
  const { latest, today } = flow.data;
  const [problems, setProblems] = useState<Partial<Record<PeriodCard, string>>>({});
  const { mutate, isPending, error } = useMutation({
    mutationFn: async (requests: Map<PeriodCard, CreditedPeriodRequest>) => {
      // Each saved period is remembered at once: a second attempt does not add it twice.
      for (const card of periodCards) {
        const { id } = drafts[card];
        const request = requests.get(card);
        if (request) {
          const saved: CreditedPeriod = await (id === undefined
            ? createCreditedPeriod(request)
            : updateCreditedPeriod(id, request));
          onChange(card, { id: saved.id });
        } else if (id !== undefined) {
          await deleteCreditedPeriod(id);
          onChange(card, { id: undefined });
        }
      }
      await client.invalidateQueries({ queryKey: creditedPeriodsQuery.queryKey });
      await flow.goOn('absences');
    },
  });
  const submit = () => {
    const requests = new Map<PeriodCard, CreditedPeriodRequest>();
    const found: typeof problems = {};
    for (const card of periodCards.filter((one) => drafts[one].isOn)) {
      const { request, problem } = readCard(card, drafts[card]);
      if (request) requests.set(card, request);
      else found[card] = problem;
    }
    setProblems(found);
    if (Object.keys(found).length === 0) mutate(requests);
  };
  const isEmpty = periodCards.every((card) => !drafts[card].isOn);
  return (
    <OnboardingStep
      step="absences"
      flow={flow}
      title="Avez-vous eu une absence ou une formation ?"
      intro={`Depuis le ${formatDate(countedFrom(latest, today))}. Cochez ce qui vous concerne, ou continuez directement.`}
      nextLabel={isEmpty ? 'Rien à signaler, voir mon résultat' : 'Voir mon résultat'}
      isPending={isPending}
      error={error}
      onSubmit={submit}
    >
      <div className="grid gap-2.5">
        {periodCards.map((card) => (
          <AbsenceCard
            key={card}
            card={card}
            draft={drafts[card]}
            problem={problems[card]}
            onChange={(changes) => {
              setProblems({ ...problems, [card]: undefined });
              onChange(card, changes);
            }}
          />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        Les dates suffisent : aucun détail médical ne vous est demandé. Une autre période, un arrêt
        pendant un contrat ou une affection de longue durée s’ajoutent ensuite, depuis la page «
        Droits et absences ».
      </p>
    </OnboardingStep>
  );
}

interface AbsenceCardProps {
  card: PeriodCard;
  draft: PeriodDraft;
  problem: string | undefined;
  onChange: (changes: Partial<PeriodDraft>) => void;
}

function AbsenceCard({ card, draft, problem, onChange }: AbsenceCardProps) {
  const { label, hint } = cardTexts[card];
  const { isOn, parentalKind, startDate, endDate, hours } = draft;
  const kind = kindOf(card, draft);
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'rounded-xl border',
        isOn ? 'border-primary bg-secondary' : 'border-border-strong bg-card',
      )}
    >
      <label className="flex cursor-pointer items-center gap-3.5 px-4.5 py-3.5">
        <input
          type="checkbox"
          aria-label={label}
          className="size-5.5 shrink-0 accent-primary"
          checked={isOn}
          onChange={() => {
            onChange({ isOn: !isOn });
          }}
        />
        <span>
          <span className="block font-semibold">{label}</span>
          <span className="block text-sm text-soft-foreground">{hint}</span>
        </span>
      </label>
      {isOn && (
        <div className="grid gap-4 px-4.5 pb-4.5 md:pl-13.5">
          {card === 'parental' && (
            <ChoiceField
              label="Nature"
              options={parentalKinds}
              value={parentalKind}
              onValueChange={(value) => {
                onChange({ parentalKind: value });
              }}
            />
          )}
          <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-[repeat(3,minmax(0,13rem))]">
            <DateField
              label="Du"
              min={contractDateMin}
              max={contractDateMax}
              value={startDate}
              onChange={(value) => {
                onChange({ startDate: value });
              }}
            />
            <DateField
              label="Au"
              min={startDate || contractDateMin}
              max={contractDateMax}
              value={endDate}
              onChange={(value) => {
                onChange({ endDate: value });
              }}
            />
            {card === 'training' && (
              <Field
                label="Heures"
                inputMode="decimal"
                autoComplete="off"
                value={hours}
                onChange={(event) => {
                  onChange({ hours: event.target.value });
                }}
              />
            )}
          </div>
          {problem !== undefined && <FormError>{problem}</FormError>}
          {kind && <Hint>{periodKindHints[kind]}</Hint>}
        </div>
      )}
    </div>
  );
}
