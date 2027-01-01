import { CATCH_UP_OPENINGS } from '@smi/rules';
import { ChevronRightIcon } from 'lucide-react';
import { Link } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { ElapsedNote } from '@/components/elapsed-note';
import { Brand } from '@/components/logo';
import { StepTitle } from '@/components/onboarding-step';
import { ProgressFigures } from '@/components/progress-figures';
import { ProgressGauge } from '@/components/progress-gauge';
import { Button } from '@/components/ui/button';
import { entitlementsPath, isGeneral } from '@/lib/entitlements';
import { forecastGeneral, generalEndTitle } from '@/lib/general-end';
import type { OnboardingFlow } from '@/lib/onboarding';
import { describeOption, optionOf } from '@/lib/option';
import { paymentsPath } from '@/lib/payments';
import { formatDate, progressDisclaimer } from '@/lib/progress';
import { describeGoal, describeOutlook, findElapsed } from '@/lib/progress-goal';

/** End of the assistant: where the hours stand, and what can be added later. */
export function OnboardingResult({ flow: { data, goTo } }: { flow: OnboardingFlow }) {
  const { progress, latest, today } = data;
  const forecast = forecastGeneral(data, latest);
  const elapsed = findElapsed(latest, forecast, today);
  return (
    <div className="min-h-dvh">
      <header className="px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-1.5 md:bg-sidebar md:px-[clamp(1.25rem,3.5vw,3.5rem)] md:py-5">
        <Brand />
      </header>
      <main className="mx-auto grid max-w-[80rem] gap-7.5 px-5 pt-5 pb-10 md:px-[clamp(1.25rem,3.5vw,3.5rem)] md:pt-10">
        <StepTitle title="Tout est prêt" intro="Voici où vous en êtes aujourd’hui." />
        <section
          aria-labelledby="result"
          className="grid gap-6 rounded-[1.25rem] bg-panel px-5.5 py-6.5 text-white md:gap-7 md:px-11 md:py-10"
        >
          <div className="grid gap-2.5">
            <h2
              id="result"
              className="text-3xl leading-[1.05] font-bold tracking-[-0.03em] text-balance md:text-[2.625rem]"
            >
              {latest && isGeneral(latest)
                ? describeOption(optionOf(data, latest), data).title
                : describeGoal(progress)}
            </h2>
            <p className="text-panel-foreground md:text-[1.0625rem]">{describeOutlook(data)}</p>
          </div>
          <ProgressGauge progress={progress} elapsed={elapsed} />
          <ProgressFigures progress={progress} />
          {elapsed && <ElapsedNote elapsed={elapsed} progress={progress} />}
          {forecast && (
            <p className="text-sm text-panel-foreground">
              {generalEndTitle} :{' '}
              <strong className="font-semibold whitespace-nowrap text-white">
                {formatDate(forecast.end)}
              </strong>
              . Le montant du nouveau droit sera vérifié avec vos bruts.
            </p>
          )}
          <ButtonLink
            to="/"
            className="h-12.5 bg-panel-accent px-6.5 text-base font-semibold text-panel-accent-foreground hover:bg-panel-accent/90 focus-visible:ring-white md:justify-self-start"
          >
            Aller à mon accueil
          </ButtonLink>
        </section>
        <section aria-labelledby="further" className="grid gap-3">
          <h2 id="further" className="text-xl leading-tight font-bold">
            Pour aller plus loin, quand vous voudrez
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            <FurtherLink
              to={entitlementsPath}
              title="Ajouter vos droits précédents"
              detail={`${String(CATCH_UP_OPENINGS)} droits en dix ans donnent accès à la clause de rattrapage.`}
            />
            <FurtherLink
              to={paymentsPath}
              title="Compléter les bruts de vos contrats"
              detail="Pour suivre ce que chaque employeur vous doit, et estimer votre allocation."
            />
          </div>
        </section>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <Button
            variant="link"
            className="h-11 px-0 text-[0.9375rem]"
            onClick={() => {
              goTo('absences');
            }}
          >
            Revenir à mes réponses
          </Button>
          <p className="text-[0.8125rem] text-muted-foreground">{progressDisclaimer}</p>
        </div>
      </main>
    </div>
  );
}

const FurtherLink = ({ to, title, detail }: { to: string; title: string; detail: string }) => (
  <Link
    to={to}
    className="flex items-center gap-4 rounded-xl border border-border-strong bg-card px-4.5 py-4 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
  >
    <span className="min-w-0 flex-1">
      <span className="block font-semibold">{title}</span>{' '}
      <span className="block text-sm text-soft-foreground">{detail}</span>
    </span>
    <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />
  </Link>
);
