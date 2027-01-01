import {
  onboardingSchema,
  onboardingStateSchema,
  onboardingStepSchema,
  type Onboarding,
  type OnboardingSituation,
  type OnboardingStep,
} from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { sendAndRead } from '@/lib/api';
import type { ProgressData } from '@/lib/use-progress';

export const onboardingPath = '/bienvenue';

/** Addresses of the steps, so that going back in the browser goes back in the assistant. */
export const stepPaths: Record<OnboardingStep, string> = {
  situation: onboardingPath,
  right: `${onboardingPath}/droit`,
  contracts: `${onboardingPath}/contrats`,
  absences: `${onboardingPath}/absences`,
  done: `${onboardingPath}/resultat`,
};

const allSteps = onboardingStepSchema.options;

/** Step that an address shows. Undefined when there is none. */
export const stepOfPath = (pathname: string) => {
  const path = pathname.replace(/\/+$/, '');
  return allSteps.find((step) => stepPaths[step] === path);
};

export const onboardingQuery = queryOptions({
  queryKey: ['onboarding'],
  queryFn: async ({ signal }) =>
    (await sendAndRead(onboardingStateSchema, '/api/onboarding', { signal })).onboarding,
});

export const saveOnboarding = (body: Onboarding) =>
  sendAndRead(onboardingSchema, '/api/onboarding', { method: 'PUT', body });

export const newOnboarding: Onboarding = { step: 'situation', situation: null, trade: null };

/** Names of the steps in the progress bar. */
export const stepNames: Record<FormStep, string> = {
  situation: 'Situation',
  right: 'Droit',
  contracts: 'Contrats',
  absences: 'Absences',
};

/** Steps that ask for something. */
export type FormStep = Exclude<OnboardingStep, 'done'>;

/** Those who never had any rights are not asked about them. */
export const stepsOf = (situation: OnboardingSituation | null): FormStep[] =>
  situation === 'first'
    ? ['situation', 'contracts', 'absences']
    : ['situation', 'right', 'contracts', 'absences'];

const stepAfter = (step: FormStep, situation: OnboardingSituation | null): OnboardingStep => {
  const steps = stepsOf(situation);
  return steps[steps.indexOf(step) + 1] ?? 'done';
};

export const stepBefore = (
  step: OnboardingStep,
  situation: OnboardingSituation | null,
): FormStep => {
  const steps = stepsOf(situation);
  return step === 'done' ? 'absences' : (steps[steps.indexOf(step) - 1] ?? 'situation');
};

/** A step opens once those before it are done. */
export function canOpen({ step, situation }: Onboarding, asked: OnboardingStep): boolean {
  if (asked === 'situation') return true;
  if (situation === null) return false;
  const isListed = asked === 'done' || stepsOf(situation).includes(asked);
  return isListed && allSteps.indexOf(asked) <= allSteps.indexOf(step);
}

/**
 * Records that a step is done, and tells which one comes next. Going through a step again does not
 * lose those that follow, unless the situation is another one.
 */
export function completeStep(
  before: Onboarding,
  step: FormStep,
  answers: Partial<Pick<Onboarding, 'situation' | 'trade'>> = {},
): { saved: Onboarding; next: OnboardingStep } {
  const merged = { ...before, ...answers };
  const next = stepAfter(step, merged.situation);
  const isAhead = allSteps.indexOf(before.step) > allSteps.indexOf(next);
  const isSame = merged.situation === before.situation;
  const isKept = before.step === 'done' || (isAhead && isSame);
  return { saved: { ...merged, step: isKept ? before.step : next }, next };
}

/** Steps that are left, for someone who stopped before the end. */
export function remainingSteps({ step, situation }: Onboarding): FormStep[] {
  return stepsOf(situation).filter((one) => allSteps.indexOf(one) >= allSteps.indexOf(step));
}

/**
 * Tells whether to open the assistant: nobody left it, and nothing was entered yet. The accounts
 * that were used before it existed do not see it.
 */
export function isFirstUse(
  onboarding: Onboarding | null | undefined,
  { contracts, latest, career }: Pick<ProgressData, 'contracts' | 'latest' | 'career'>,
): boolean {
  const isEmpty = (list: unknown[] | undefined) => (list ?? []).length === 0;
  return (
    onboarding === null &&
    contracts.length === 0 &&
    latest === undefined &&
    isEmpty(career.absences) &&
    isEmpty(career.trainings)
  );
}

/** What each step needs to know, and how it moves on. */
export interface OnboardingFlow {
  onboarding: Onboarding;
  data: ProgressData;
  /** Saves that a step is done, then opens the next one. */
  goOn: (
    step: FormStep,
    answers?: Partial<Pick<Onboarding, 'situation' | 'trade'>>,
  ) => Promise<unknown>;
  goTo: (step: OnboardingStep) => void;
  /** Goes to the home page, which offers to come back. */
  leave: () => void;
  /** Why the assistant could not be left. */
  leaveError: Error | null;
}
