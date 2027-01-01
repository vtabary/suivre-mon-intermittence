import type { OnboardingStep } from '@smi/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { FormError } from '@/components/form';
import { AbsencesStep } from '@/components/onboarding-absences';
import { ContractsStep } from '@/components/onboarding-contracts';
import { OnboardingResult } from '@/components/onboarding-result';
import { RightStep } from '@/components/onboarding-right';
import { SituationStep } from '@/components/onboarding-situation';
import { Loading } from '@/layout/loading';
import { describeError } from '@/lib/api';
import { creditedPeriodsQuery } from '@/lib/credited-periods';
import { employersQuery } from '@/lib/employers';
import {
  canOpen,
  completeStep,
  newOnboarding,
  onboardingQuery,
  saveOnboarding,
  stepOfPath,
  stepPaths,
  type OnboardingFlow,
} from '@/lib/onboarding';
import { readPeriods, type PeriodDrafts } from '@/lib/onboarding-periods';
import { useProgress } from '@/lib/use-progress';

/** Assistant of the first use. Each step saves what it asks for, and has its own address. */
export function OnboardingPage() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { data, error: progressError } = useProgress();
  const saved = useQuery(onboardingQuery);
  const employers = useQuery(employersQuery);
  const periods = useQuery(creditedPeriodsQuery);
  // Kept from one step to another, to come back to it with the same answers.
  const [drafts, setDrafts] = useState<PeriodDrafts>();
  const onboarding = saved.data ?? newOnboarding;

  const save = async (body: typeof onboarding) => {
    client.setQueryData(onboardingQuery.queryKey, await saveOnboarding(body));
  };
  const open = (step: OnboardingStep) => navigate(stepPaths[step]);
  const { mutate: leave, error: leaveError } = useMutation({
    mutationFn: async () => {
      await save(onboarding);
      await navigate('/');
    },
  });

  const error = progressError ?? saved.error ?? employers.error ?? periods.error;
  if (!data || saved.data === undefined || !employers.data || !periods.data) {
    return error ? (
      <main className="p-5">
        <FormError>{describeError(error)}</FormError>
      </main>
    ) : (
      <Loading />
    );
  }

  const step = stepOfPath(pathname);
  if (!step || !canOpen(onboarding, step)) {
    return <Navigate to={stepPaths[step ? onboarding.step : 'situation']} replace />;
  }
  const flow: OnboardingFlow = {
    onboarding,
    data,
    leaveError,
    leave,
    goTo: (asked) => void open(asked),
    goOn: async (done, answers) => {
      const { saved: changed, next } = completeStep(onboarding, done, answers);
      await save(changed);
      await open(next);
    },
  };
  switch (step) {
    case 'situation':
      return <SituationStep flow={flow} />;
    case 'right':
      return <RightStep flow={flow} />;
    case 'contracts':
      return <ContractsStep flow={flow} employers={employers.data} />;
    case 'absences': {
      const initial = readPeriods(periods.data);
      return (
        <AbsencesStep
          flow={flow}
          drafts={drafts ?? initial}
          onChange={(card, changes) => {
            setDrafts((current = initial) => ({
              ...current,
              [card]: { ...current[card], ...changes },
            }));
          }}
        />
      );
    }
    case 'done':
      return <OnboardingResult flow={flow} />;
  }
}
