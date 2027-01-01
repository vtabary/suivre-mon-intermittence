import type { Employer, Onboarding } from '@smi/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cn } from 'cn';
import { CheckIcon } from 'lucide-react';
import { Link } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { ElapsedNote } from '@/components/elapsed-note';
import { FormError } from '@/components/form';
import { linkFocusClass, titleClass, UpcomingSection } from '@/components/home-sections';
import { ProgressGauge } from '@/components/progress-gauge';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';
import { currentEntitlement, entitlementsPath, isGeneral } from '@/lib/entitlements';
import { forecastGeneral } from '@/lib/general-end';
import {
  onboardingQuery,
  remainingSteps,
  saveOnboarding,
  stepPaths,
  stepsOf,
  type FormStep,
} from '@/lib/onboarding';
import { formatDate } from '@/lib/progress';
import { describeDelay, findElapsed } from '@/lib/progress-goal';
import type { ProgressData } from '@/lib/use-progress';

const numbers = ['', 'une étape', 'deux étapes', 'trois étapes', 'quatre étapes'];

interface ResumeProps {
  onboarding: Onboarding;
  data: ProgressData;
}

const nameStep = (step: FormStep, { situation }: Onboarding) =>
  ({
    situation: 'Situation',
    right:
      situation === 'general'
        ? 'Droit au chômage'
        : situation === 'ended'
          ? 'Dernier droit'
          : 'Droit en cours',
    contracts: 'Contrats',
    absences: 'Absences et formations',
  })[step];

/** Takes the place of the hours on the home page, while the assistant was left before any contract. */
export function ResumePanel({ onboarding, data }: ResumeProps) {
  const { progress, latest, today } = data;
  const remaining = remainingSteps(onboarding);
  const elapsed = findElapsed(latest, forecastGeneral(data, latest), today);
  return (
    <section
      aria-labelledby="resume"
      className="-mx-5 grid gap-6 rounded-b-3xl bg-panel px-5 pt-6 pb-7 text-white md:mx-0 md:rounded-[1.25rem] md:p-8 xl:px-10 xl:py-9"
    >
      <h2
        id="resume"
        className="text-3xl leading-[1.05] font-bold tracking-[-0.03em] text-balance xl:text-[2.5rem]"
      >
        Il reste {numbers[remaining.length]} pour connaître vos heures
      </h2>
      <ul className="grid gap-1">
        {stepsOf(onboarding.situation).map((step) => {
          const isDone = !remaining.includes(step);
          const isSkipped = step === 'right' && latest === undefined;
          return (
            <li
              key={step}
              className={cn(
                'flex min-h-8.5 items-center gap-3',
                isDone ? 'text-panel-foreground' : 'font-semibold',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full',
                  isDone && !isSkipped
                    ? 'bg-panel-accent text-panel-accent-foreground'
                    : 'border-2 border-panel-border',
                )}
              >
                {isDone && !isSkipped && <CheckIcon className="size-3.5" strokeWidth={3} />}
              </span>
              {nameStep(step, onboarding)}
              {isDone && (isSkipped ? ', à compléter plus tard' : ', fait')}
            </li>
          );
        })}
      </ul>
      <ButtonLink
        to={stepPaths[onboarding.step]}
        className="h-12.5 bg-panel-accent px-6.5 text-base font-semibold text-panel-accent-foreground hover:bg-panel-accent/90 focus-visible:ring-white md:justify-self-start"
      >
        Reprendre la saisie
      </ButtonLink>
      <ProgressGauge progress={progress} elapsed={elapsed} />
      {elapsed && <ElapsedNote elapsed={elapsed} progress={progress} />}
    </section>
  );
}

/** What the home page can already show below the panel. */
export function ResumeSections({ data, employers }: { data: ProgressData; employers: Employer[] }) {
  const { latest, today } = data;
  const current = currentEntitlement(latest ? [latest] : [], today);
  const end = current && (forecastGeneral(data, current)?.end ?? current.anniversaryDate);
  return (
    <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
      {current && end !== undefined && (
        <section aria-labelledby="right" className="grid content-start gap-2">
          <h2 id="right" className={titleClass}>
            Droit en cours
          </h2>
          <p className="text-soft-foreground">
            {isGeneral(current) ? 'Fin estimée le' : 'Jusqu’au'} {formatDate(end)}
            {end >= today && `, ${describeDelay(today, end)}`}.
          </p>
          <Link
            to={entitlementsPath}
            className={cn(
              'justify-self-start rounded-sm font-medium text-primary underline underline-offset-4',
              linkFocusClass,
            )}
          >
            Voir mes droits
          </Link>
        </section>
      )}
      <UpcomingSection data={data} employers={employers} />
    </div>
  );
}

/** Same offer once there are contracts: the hours are shown, and the rest can be given up. */
export function ResumeCard({ onboarding }: Pick<ResumeProps, 'onboarding'>) {
  const client = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => saveOnboarding({ ...onboarding, step: 'done' }),
    onSuccess: (saved) => {
      client.setQueryData(onboardingQuery.queryKey, saved);
    },
  });
  const remaining = remainingSteps(onboarding);
  return (
    <section
      aria-label="Configuration à terminer"
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border bg-card px-4.5 py-4"
    >
      <p className="min-w-0">
        <strong className="font-semibold">Il reste {numbers[remaining.length]} :</strong>{' '}
        {remaining.map((step) => nameStep(step, onboarding)).join(', ')}.
      </p>
      <div className="flex flex-wrap gap-2">
        <ButtonLink size="lg" to={stepPaths[onboarding.step]}>
          Reprendre la saisie
        </ButtonLink>
        <Button
          variant="outline"
          size="lg"
          disabled={isPending}
          onClick={() => {
            mutate();
          }}
        >
          Ignorer
        </Button>
      </div>
      {error && <FormError>{describeError(error)}</FormError>}
    </section>
  );
}
