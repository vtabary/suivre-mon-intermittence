import { GENERAL_MONTH_DAYS, REFERENCE_PERIOD_DAYS } from '@smi/rules';
import { contractDateMax, contractDateMin, type EntitlementRequest } from '@smi/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PencilIcon } from 'lucide-react';
import { useState } from 'react';
import { DateField } from '@/components/date-field';
import { ChoiceField, Field } from '@/components/form';
import { Hint } from '@/components/hint';
import { OnboardingStep } from '@/components/onboarding-step';
import { Button } from '@/components/ui/button';
import {
  readDraft,
  readGeneralEnd,
  usualAnniversary,
  type EntitlementDraft,
} from '@/lib/entitlement-draft';
import {
  createEntitlement,
  entitlementsQuery,
  isGeneral as isOfGeneralScheme,
  updateEntitlement,
} from '@/lib/entitlements';
import type { OnboardingFlow } from '@/lib/onboarding';
import {
  countedFrom,
  describeMismatch,
  describeRightProblem,
  startDraft,
  toTypedRight,
} from '@/lib/onboarding-right';
import { formatDate } from '@/lib/progress';

/** Second step: the rights in progress, or the last ones. */
export function RightStep({ flow }: { flow: OnboardingFlow }) {
  const client = useQueryClient();
  const {
    onboarding: { situation, trade },
    data: { latest, today },
  } = flow;
  const isGeneral = situation === 'general';
  const [draft, setDraft] = useState(() => startDraft(latest, situation, trade));
  // The anniversary is deduced from the end of the contract, unless the notification differs.
  const [hasOwnAnniversary, setHasOwnAnniversary] = useState(
    () => !isGeneral && draft.anniversaryDate !== usualAnniversary(draft.contractEndDate),
  );
  const [problem, setProblem] = useState<string>();
  const { mutate, isPending, error } = useMutation({
    mutationFn: async (body?: EntitlementRequest) => {
      if (body) {
        await (latest ? updateEntitlement(latest.id, body) : createEntitlement(body));
        await client.invalidateQueries({ queryKey: entitlementsQuery.queryKey });
      }
      await flow.goOn('right');
    },
  });
  const change = (changes: Partial<EntitlementDraft>) => {
    setDraft({ ...draft, ...changes });
    setProblem(undefined);
  };
  const mismatch = describeMismatch(draft, situation, today);
  const typed = mismatch === undefined ? toTypedRight(draft) : undefined;
  const isKindKept = latest === undefined || isOfGeneralScheme(latest) === isGeneral;
  return (
    <OnboardingStep
      step="right"
      flow={flow}
      title={
        isGeneral
          ? 'Votre droit au chômage'
          : situation === 'ended'
            ? 'Votre dernier droit'
            : 'Votre droit en cours'
      }
      intro={
        isGeneral
          ? 'Pour savoir quand demander le droit d’option, c’est-à-dire renoncer à ce droit pour un droit d’annexe 8 ou 10.'
          : 'Ces informations figurent sur la notification de droits envoyée par France Travail.'
      }
      right={typed ?? latest}
      isPending={isPending}
      problem={mismatch ?? problem}
      error={error}
      onSubmit={() => {
        const found = mismatch ?? describeRightProblem(draft);
        setProblem(found);
        if (found === undefined) mutate(readDraft(draft).data);
      }}
      onSkip={() => {
        mutate(undefined);
      }}
    >
      {!isKindKept && (
        <Hint>Ces informations remplaceront le droit déjà saisi, qui est d’un autre type.</Hint>
      )}
      <div className="grid gap-4.5 sm:grid-cols-2">
        <DateField
          label="Fin de contrat retenue"
          hint="Dernier jour du contrat qui a ouvert le droit."
          min={contractDateMin}
          max={today}
          value={draft.contractEndDate}
          onChange={(contractEndDate) => {
            change({
              contractEndDate,
              ...(!hasOwnAnniversary &&
                !isGeneral && { anniversaryDate: usualAnniversary(contractEndDate) }),
            });
          }}
        />
        <Field
          label="Allocation journalière brute, en euros (facultatif)"
          hint="Montant de votre notification, par exemple 52,43."
          inputMode="decimal"
          autoComplete="off"
          required={false}
          value={draft.allowance}
          onChange={(event) => {
            change({ allowance: event.target.value });
          }}
        />
        {isGeneral && (
          <>
            <Field
              label="Jours d’indemnisation restants"
              hint="Nombre affiché sur votre espace France Travail."
              inputMode="numeric"
              autoComplete="off"
              value={draft.remaining}
              onChange={(event) => {
                change({ remaining: event.target.value });
              }}
            />
            <DateField
              label="À la date du"
              hint="Date affichée à côté de ce nombre."
              min={draft.contractEndDate || contractDateMin}
              max={contractDateMax}
              value={draft.remainingOn}
              onChange={(remainingOn) => {
                change({ remainingOn });
              }}
            />
          </>
        )}
      </div>
      {!isGeneral && (
        <ChoiceField
          label="Annexe de ce droit"
          options={annexeOptions}
          value={draft.annexe}
          onValueChange={(annexe) => {
            change({ annexe });
          }}
        />
      )}
      <RightEnd
        draft={draft}
        isGeneral={isGeneral}
        today={today}
        isValid={mismatch === undefined}
        onEdit={
          hasOwnAnniversary
            ? undefined
            : () => {
                setHasOwnAnniversary(true);
              }
        }
      />
      {hasOwnAnniversary && !isGeneral && (
        <div className="max-w-80">
          <DateField
            label="Date anniversaire"
            hint="À modifier si votre notification en donne une autre, par exemple après une clause de rattrapage."
            min={draft.contractEndDate || contractDateMin}
            max={contractDateMax}
            value={draft.anniversaryDate}
            onChange={(anniversaryDate) => {
              change({ anniversaryDate });
            }}
          />
        </div>
      )}
      <details>
        <summary className="min-h-11 cursor-pointer rounded-sm leading-11 font-medium text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
          Je n’ai pas ma notification sous la main
        </summary>
        <p className="max-w-[62ch] text-soft-foreground">
          Cherchez-la parmi les courriers de votre espace personnel France Travail. Vous pouvez
          aussi passer cette étape : nous compterons vos heures des {REFERENCE_PERIOD_DAYS} derniers
          jours, et vous ajouterez votre droit plus tard.
        </p>
      </details>
    </OnboardingStep>
  );
}

export const annexeOptions = [
  ['10', 'Artiste, annexe 10'],
  ['8', 'Technicien, annexe 8'],
] as const;

interface RightEndProps {
  draft: EntitlementDraft;
  isGeneral: boolean;
  today: string;
  /** Tells whether the rights match the situation. */
  isValid: boolean;
  /** Undefined once the anniversary has a field of its own. */
  onEdit: (() => void) | undefined;
}

/** What is deduced from the fields: the end of the rights, and the contracts that count. */
function RightEnd({ draft, isGeneral, today, isValid, onEdit }: RightEndProps) {
  const end = isGeneral ? readGeneralEnd(draft) : draft.anniversaryDate;
  if (end === undefined || end === '' || draft.contractEndDate === '') return null;
  const isCurrent = !isGeneral && end >= today;
  const from = formatDate(
    countedFrom(
      {
        annexe: isGeneral ? 'general' : '10',
        contractEndDate: draft.contractEndDate,
        anniversaryDate: end,
      },
      today,
    ),
  );
  return (
    <div
      role="status"
      className="grid gap-1.5 rounded-xl bg-secondary px-5 py-4.5 text-secondary-foreground"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="text-[1.0625rem] font-semibold">
          {isGeneral ? 'Fin de droits au plus tôt' : 'Date anniversaire'} : {formatDate(end)}
        </p>
        {!isGeneral && onEdit && (
          <Button
            type="button"
            variant="outline"
            className="h-11"
            aria-label="Modifier la date anniversaire"
            onClick={onEdit}
          >
            <PencilIcon />
            Modifier
          </Button>
        )}
      </div>
      {isValid && (
        <p className="text-[0.9375rem]">
          {isCurrent
            ? `Vos heures comptent à partir du ${from}. Nous ne vous demanderons pas vos contrats d’avant.`
            : `Nous vous demanderons vos contrats depuis le ${from}.`}
        </p>
      )}
      <p className="text-sm">
        {isGeneral
          ? `Un mois complet compte ${String(GENERAL_MONTH_DAYS)} jours, quelle que soit sa longueur. Les jours non indemnisés, par exemple quand vous travaillez, repoussent cette date.`
          : onEdit &&
            'Un an après la fin de contrat, sauf si votre notification indique autre chose.'}
      </p>
    </div>
  );
}
