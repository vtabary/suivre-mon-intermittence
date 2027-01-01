import type { Progress } from '@smi/rules';
import type { Entitlement } from '@smi/schemas';
import { useEffect, useRef, type ReactNode } from 'react';
import { FormError } from '@/components/form';
import { Brand } from '@/components/logo';
import { LaterButton, PhoneHeader, WideHeader } from '@/components/onboarding-header';
import { OnboardingGauge, OnboardingProgress } from '@/components/onboarding-progress';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';
import { useWideScreen } from '@/lib/media';
import { stepBefore, type FormStep, type OnboardingFlow } from '@/lib/onboarding';

interface OnboardingStepProps {
  step: FormStep;
  flow: OnboardingFlow;
  title: string;
  intro: string;
  /** Hours that are shown, when what is being typed changes them. */
  progress?: Progress;
  /** Rights that are shown, when they are being typed. */
  right?: Entitlement | undefined;
  nextLabel?: string;
  isPending: boolean;
  /** What is wrong in the fields. */
  problem?: string | undefined;
  /** Why the server refused. */
  error?: Error | null;
  /** Saves the step, then goes on. */
  onSubmit: () => void;
  /** Without it, the step cannot be passed over. */
  onSkip?: () => void;
  children: ReactNode;
}

/** Frame of a step: where it stands, its fields, its buttons, and the gauge that it fills. */
export function OnboardingStep({
  step,
  flow,
  title,
  intro,
  progress = flow.data.progress,
  right = flow.data.latest,
  nextLabel = 'Continuer',
  isPending,
  problem,
  error,
  onSubmit,
  onSkip,
  children,
}: OnboardingStepProps) {
  const isWide = useWideScreen();
  const isFirst = step === 'situation';
  const shownError = error ?? flow.leaveError;
  const gauge = { step, flow, progress, right };
  const message =
    problem !== undefined ? (
      <FormError>{problem}</FormError>
    ) : (
      shownError && <FormError>{describeError(shownError)}</FormError>
    );
  const fields = (
    <>
      {children}
      {message}
    </>
  );
  const submit = (event: { preventDefault: () => void }) => {
    event.preventDefault();
    onSubmit();
  };

  if (isWide) {
    return (
      <div className="min-h-dvh">
        <WideHeader step={step} flow={flow} />
        <main className="mx-auto grid max-w-[80rem] items-start gap-x-14 gap-y-9 px-[clamp(1.25rem,3.5vw,3.5rem)] py-10 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)]">
          <form className="grid min-w-0 gap-8" aria-label={title} onSubmit={submit}>
            <StepTitle title={title} intro={intro} />
            {fields}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 border-t pt-5.5">
              {!isFirst && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-12.5 px-4.5 text-base"
                  onClick={() => {
                    flow.goTo(stepBefore(step, flow.onboarding.situation));
                  }}
                >
                  Retour
                </Button>
              )}
              <span className="flex-1" />
              {onSkip && (
                <Button
                  type="button"
                  variant="link"
                  className="h-12.5 px-2 text-base"
                  disabled={isPending}
                  onClick={onSkip}
                >
                  Passer cette étape
                </Button>
              )}
              <Button
                type="submit"
                className="h-12.5 px-6.5 text-base font-semibold"
                disabled={isPending}
              >
                {nextLabel}
              </Button>
            </div>
          </form>
          <OnboardingProgress {...gauge} />
        </main>
      </div>
    );
  }
  return (
    <main className="flex min-h-dvh flex-col">
      {isFirst ? (
        <header className="grid gap-5.5 rounded-b-3xl bg-panel px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-6.5 text-white [--logo-lit:var(--panel-accent)] [--logo-stage:#ffffff] [--logo-unlit:#2b7787]">
          <div className="flex items-center justify-between gap-3">
            <Brand />
            <LaterButton className="text-white" onClick={flow.leave} />
          </div>
          <StepTitle title={title} intro={intro} isOnPanel />
        </header>
      ) : (
        <PhoneHeader step={step} flow={flow} />
      )}
      <form className="flex flex-1 flex-col" aria-label={title} onSubmit={submit}>
        <div className="grid gap-6.5 px-5 pt-5 pb-8">
          {!isFirst && <StepTitle title={title} intro={intro} />}
          {fields}
        </div>
        <div className="sticky bottom-0 z-10 mt-auto grid gap-3.5 rounded-t-[1.25rem] bg-panel px-5 pt-4.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-white [@media(max-height:36rem)]:static">
          <OnboardingGauge {...gauge} />
          <Button
            type="submit"
            className="h-12.5 bg-panel-accent text-base font-semibold text-panel-accent-foreground hover:bg-panel-accent/90 focus-visible:ring-white"
            disabled={isPending}
          >
            {nextLabel}
          </Button>
          {onSkip && (
            <Button
              type="button"
              variant="link"
              className="-my-1.5 h-11 text-[0.9375rem] text-white focus-visible:ring-white"
              disabled={isPending}
              onClick={onSkip}
            >
              Passer cette étape
            </Button>
          )}
        </div>
      </form>
    </main>
  );
}

interface StepTitleProps {
  title: string;
  intro: string;
  isOnPanel?: boolean;
}

/** Takes the focus, so that a screen reader announces the step that opens. */
export function StepTitle({ title, intro, isOnPanel = false }: StepTitleProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="grid gap-2.5">
      <title>{`${title} · Suivre mon intermittence`}</title>
      <h1
        ref={heading}
        tabIndex={-1}
        className="text-[1.75rem] leading-[1.1] font-bold tracking-[-0.03em] text-balance outline-none md:text-[2.375rem]"
      >
        {title}
      </h1>
      <p className={isOnPanel ? 'text-panel-foreground' : 'max-w-[62ch] text-soft-foreground'}>
        {intro}
      </p>
    </div>
  );
}
