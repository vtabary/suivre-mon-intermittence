import { REQUIRED_HOURS, type Progress } from '@smi/rules';
import type { Entitlement } from '@smi/schemas';
import { ElapsedNote } from '@/components/elapsed-note';
import { ProgressFigures } from '@/components/progress-figures';
import { ProgressGauge } from '@/components/progress-gauge';
import { isGeneral } from '@/lib/entitlements';
import { forecastGeneral, generalEndTitle } from '@/lib/general-end';
import type { FormStep, OnboardingFlow } from '@/lib/onboarding';
import { formatDate, formatHours, totalHours } from '@/lib/progress';
import { describeGoal, findElapsed } from '@/lib/progress-goal';

interface OnboardingProgressProps {
  step: FormStep;
  flow: OnboardingFlow;
  progress: Progress;
  right: Entitlement | undefined;
}

/** The hours mean nothing before the contracts are asked for. */
const hasHours = ({ step, progress }: Pick<OnboardingProgressProps, 'step' | 'progress'>) =>
  step === 'contracts' || step === 'absences' || totalHours(progress) > 0;

/** Gauge beside the fields of a large screen. */
export function OnboardingProgress(props: OnboardingProgressProps) {
  const { step, flow, progress, right } = props;
  const { data } = flow;
  const forecast = forecastGeneral(data, right);
  const elapsed = step === 'situation' ? undefined : findElapsed(right, forecast, data.today);
  const end = forecast?.end ?? (right && !isGeneral(right) ? right.anniversaryDate : undefined);
  const isFilled = hasHours(props);
  return (
    <aside
      aria-label={`Votre progression vers ${formatHours(REQUIRED_HOURS)}`}
      className="grid gap-5 rounded-[1.25rem] bg-panel p-7 text-white lg:sticky lg:top-6"
    >
      <div role="status" className="grid gap-1.5">
        <p className="font-heading text-2xl leading-[1.15] font-bold tracking-tight">
          {isFilled ? describeGoal(progress) : `${formatHours(REQUIRED_HOURS)} à réunir`}
        </p>
        <p className="text-[0.9375rem] text-panel-foreground">
          {isFilled
            ? `${formatHours(totalHours(progress))} sur ${formatHours(progress.requiredHours)}, dates prévues comprises.`
            : 'La jauge se remplira à mesure que vous ajouterez vos heures.'}
        </p>
      </div>
      <ProgressGauge progress={progress} elapsed={elapsed} />
      {isFilled && <ProgressFigures progress={progress} isCompact />}
      {isFilled && elapsed && <ElapsedNote elapsed={elapsed} progress={progress} />}
      {elapsed && end !== undefined && (
        <p className="flex flex-wrap justify-between gap-x-3 border-t border-panel-border pt-4 text-[0.9375rem]">
          <span className="text-panel-foreground">
            {forecast ? generalEndTitle : 'Date anniversaire'}
          </span>
          <strong className="font-semibold whitespace-nowrap">{formatDate(end)}</strong>
        </p>
      )}
    </aside>
  );
}

/** Same above the button of a phone, in fewer words. */
export function OnboardingGauge(props: OnboardingProgressProps) {
  const { step, flow, progress, right } = props;
  if (step === 'situation' || step === 'right' || !hasHours(props)) return null;
  const elapsed = findElapsed(right, forecastGeneral(flow.data, right), flow.data.today);
  return (
    <div className="grid gap-2">
      <p role="status" className="flex flex-wrap items-baseline justify-between gap-x-3">
        <strong className="font-heading text-[1.375rem] leading-tight font-bold tracking-tight">
          {formatHours(totalHours(progress))} sur {String(progress.requiredHours)}
        </strong>
        <span className="text-sm text-panel-foreground">
          {formatHours(progress.missingHours)} à trouver
        </span>
      </p>
      <ProgressGauge progress={progress} elapsed={elapsed} />
    </div>
  );
}
