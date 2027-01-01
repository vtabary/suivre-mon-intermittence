import { REQUIRED_HOURS } from '@smi/rules';
import {
  onboardingSituationSchema,
  onboardingTradeSchema,
  type OnboardingSituation,
} from '@smi/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { DeletionButton } from '@/components/deletion-button';
import { ChoiceField, FormError } from '@/components/form';
import { OnboardingStep } from '@/components/onboarding-step';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { deleteEntitlement, entitlementsQuery } from '@/lib/entitlements';
import { stepsOf, type OnboardingFlow } from '@/lib/onboarding';
import { plural } from '@/lib/payments';
import { formatHours } from '@/lib/progress';

const situations: Record<OnboardingSituation, { label: string; hint: string }> = {
  current: {
    label: 'J’ai un droit d’intermittent en cours',
    hint: 'France Travail vous indemnise en annexe 8 ou 10.',
  },
  general: {
    label: 'Je touche le chômage du régime général',
    hint: 'Nous chercherons quand demander le droit d’option.',
  },
  first: {
    label: `Je vise mes premières ${formatHours(REQUIRED_HOURS)}`,
    hint: 'Vous n’avez encore jamais ouvert de droit en annexe 8 ou 10.',
  },
  ended: {
    label: 'Mon dernier droit est terminé',
    hint: 'Vous réunissez des heures pour en ouvrir un nouveau.',
  },
};

/** First step: what the next ones ask for depends on it. */
export function SituationStep({ flow }: { flow: OnboardingFlow }) {
  const { onboarding } = flow;
  const [situation, setSituation] = useState(onboarding.situation);
  const [trade, setTrade] = useState(onboarding.trade ?? 'both');
  const [problem, setProblem] = useState<string>();
  const { data: rights = [] } = useQuery(entitlementsQuery);
  const titleId = useId();
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => flow.goOn('situation', { situation, trade }),
  });
  const hasUnexpectedRights = situation === 'first' && rights.length > 0;
  const stepCount = stepsOf(situation).length === 3 ? 'Trois' : 'Quatre';
  return (
    <OnboardingStep
      step="situation"
      flow={flow}
      title="Bienvenue"
      intro={`${stepCount} étapes pour savoir où vous en êtes de vos ${formatHours(REQUIRED_HOURS)}. Tout reste modifiable ensuite.`}
      isPending={isPending}
      problem={problem}
      error={error}
      onSubmit={() => {
        const found =
          situation === null
            ? 'Choisissez la réponse qui vous correspond.'
            : hasUnexpectedRights
              ? 'Supprimez d’abord ce qui est saisi comme droit, ou choisissez une autre réponse.'
              : undefined;
        setProblem(found);
        if (found === undefined) mutate();
      }}
    >
      <div className="grid gap-2.5">
        <h2 id={titleId} className="text-xl leading-tight font-bold">
          Où en sont vos droits ?
        </h2>
        <RadioGroup
          aria-labelledby={titleId}
          className="relative gap-2.5"
          value={situation ?? ''}
          onValueChange={(value) => {
            setSituation(onboardingSituationSchema.parse(value));
            setProblem(undefined);
          }}
        >
          {onboardingSituationSchema.options.map((one) => (
            <Label
              key={one}
              className="min-h-12 cursor-pointer gap-3.5 rounded-xl border border-border-strong bg-card px-4.5 py-3.5 leading-normal font-normal has-data-checked:border-primary has-data-checked:bg-secondary"
            >
              <RadioGroupItem value={one} className="size-5.5" />
              <span>
                <span className="block text-base font-semibold">{situations[one].label}</span>{' '}
                <span className="block text-sm text-soft-foreground">{situations[one].hint}</span>
              </span>
            </Label>
          ))}
        </RadioGroup>
        {hasUnexpectedRights && <RightsDeletion ids={rights.map(({ id }) => id)} />}
      </div>
      <ChoiceField
        label="Vous travaillez surtout comme"
        hint="Pour préremplir vos contrats."
        options={[
          ['10', 'Artiste'],
          ['8', 'Technicien'],
          ['both', 'Les deux'],
        ]}
        value={trade}
        onValueChange={(value) => {
          setTrade(onboardingTradeSchema.parse(value));
        }}
      />
    </OnboardingStep>
  );
}

/** Rights that were entered would change the calculation of someone who never had any. */
function RightsDeletion({ ids }: { ids: string[] }) {
  const client = useQueryClient();
  const count = plural(ids.length, 'droit est déjà saisi', 'droits sont déjà saisis');
  return (
    <div className="grid gap-2.5 rounded-xl border p-4">
      <FormError>
        {count} : il faut {ids.length > 1 ? 'les' : 'le'} supprimer pour viser un premier droit.
      </FormError>
      <DeletionButton
        label={ids.length > 1 ? 'Supprimer les droits saisis' : 'Supprimer le droit saisi'}
        description="Ses dates et son allocation seront perdues. Les contrats et les absences sont gardés."
        onDelete={async () => {
          for (const id of ids) await deleteEntitlement(id);
        }}
        onDeleted={() => client.invalidateQueries({ queryKey: entitlementsQuery.queryKey })}
      />
    </div>
  );
}
