import { cn } from 'cn';
import { ArrowLeftIcon } from 'lucide-react';
import { Brand } from '@/components/logo';
import { Button } from '@/components/ui/button';
import {
  stepBefore,
  stepNames,
  stepsOf,
  type FormStep,
  type OnboardingFlow,
} from '@/lib/onboarding';

interface StepHeaderProps {
  step: FormStep;
  flow: OnboardingFlow;
}

/** Top of a large screen: every step, and a way out. The steps that are done can be changed. */
export function WideHeader({ step, flow }: StepHeaderProps) {
  const steps = stepsOf(flow.onboarding.situation);
  const current = steps.indexOf(step);
  return (
    <header className="flex flex-wrap items-center gap-x-12 gap-y-4 bg-sidebar px-[clamp(1.25rem,3.5vw,3.5rem)] py-5">
      <Brand />
      <nav aria-label="Progression" className="min-w-0 flex-1">
        <ol className="flex gap-2">
          {steps.map((one, index) => (
            <li
              key={one}
              aria-current={one === step ? 'step' : undefined}
              className="min-w-0 flex-1"
            >
              <button
                type="button"
                disabled={index >= current}
                className={cn(
                  'grid min-h-11 w-full content-center gap-2 rounded-sm text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring',
                  index > current && 'text-muted-foreground',
                  one === step && 'font-semibold',
                )}
                onClick={() => {
                  flow.goTo(one);
                }}
              >
                <Bar isReached={index <= current} />
                {stepNames[one]}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <Button variant="link" className="h-11 px-0 text-[0.9375rem]" onClick={flow.leave}>
        Terminer plus tard
      </Button>
    </header>
  );
}

/** Same on a phone, once the first step is done. */
export function PhoneHeader({ step, flow }: StepHeaderProps) {
  const steps = stepsOf(flow.onboarding.situation);
  const current = steps.indexOf(step);
  return (
    <header className="grid gap-2 pt-[calc(0.625rem+env(safe-area-inset-top))] pr-5 pb-3.5 pl-2">
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          className="size-11 p-0"
          aria-label="Étape précédente"
          onClick={() => {
            flow.goTo(stepBefore(step, flow.onboarding.situation));
          }}
        >
          <ArrowLeftIcon className="size-5" />
        </Button>
        <p className="flex-1 text-[0.9375rem]">
          <strong className="font-semibold">{stepNames[step]}</strong>{' '}
          <span className="text-muted-foreground">
            Étape {current + 1} sur {steps.length}
          </span>
        </p>
        <LaterButton onClick={flow.leave} />
      </div>
      <div aria-hidden="true" className="flex gap-1.5 pl-3">
        {steps.map((one, index) => (
          <span key={one} className="flex-1">
            <Bar isReached={index <= current} />
          </span>
        ))}
      </div>
    </header>
  );
}

export const LaterButton = ({
  className,
  onClick,
}: {
  className?: string;
  onClick: () => void;
}) => (
  <Button variant="link" className={cn('h-11 px-0 text-[0.9375rem]', className)} onClick={onClick}>
    Plus tard
  </Button>
);

const Bar = ({ isReached }: { isReached: boolean }) => (
  <span
    aria-hidden="true"
    className={cn('block h-1.25 rounded-full', isReached ? 'bg-primary' : 'bg-border-strong')}
  />
);
