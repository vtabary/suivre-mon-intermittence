import { useQuery } from '@tanstack/react-query';
import { Outlet } from 'react-router';
import { AllowanceSection } from '@/components/allowance-section';
import { EmailConfirmationCard } from '@/components/email-confirmation-card';
import { FormError } from '@/components/form';
import { Hint } from '@/components/hint';
import { MonthsSection } from '@/components/home-months';
import { AnnexeSection, UpcomingSection } from '@/components/home-sections';
import { MonthAllowanceSection } from '@/components/month-allowance-section';
import { ProgressPanel } from '@/components/progress-panel';
import { TodoSection } from '@/components/todo-section';
import { Loading } from '@/layout/loading';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { formatDay, today } from '@/lib/date';
import { employersQuery } from '@/lib/employers';
import { progressDisclaimer } from '@/lib/progress';
import { useProgress } from '@/lib/use-progress';

/** Where the hours of the next rights stand, and what comes next. */
export function HomePage() {
  const { data, error: progressError } = useProgress();
  const { data: employers, error: employersError } = useQuery(employersQuery);
  const error = progressError ?? employersError;
  return (
    <Page title="Accueil" showBrand detail={formatDay(today())}>
      <div className="grid gap-7">
        {data && <ProgressPanel data={data} />}
        {error && <FormError>{describeError(error)}</FormError>}
        {!error && !(data && employers) && <Loading />}
        {data && (
          <Hint>
            « Faites » : les jours passés. « Prévues » : aujourd’hui et les jours à venir des
            contrats signés. « En attente de signature » : les mêmes jours, pour les contrats qui ne
            le sont pas encore. « Manquantes » : ce qu’il restera à trouver une fois toutes ces
            dates faites. Un contrat ne compte que s’il est terminé avant l’examen de vos droits.
          </Hint>
        )}
        <EmailConfirmationCard />
        {data && employers && (
          <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
            <div className="grid min-w-0 content-start gap-8">
              <TodoSection data={data} employers={employers} />
              <UpcomingSection data={data} employers={employers} />
              <MonthAllowanceSection data={data} />
            </div>
            <div className="grid min-w-0 content-start gap-8">
              <MonthsSection data={data} />
              <AnnexeSection progress={data.progress} />
              <AllowanceSection data={data} />
            </div>
          </div>
        )}
        {data && <p className="text-[0.8125rem] text-muted-foreground">{progressDisclaimer}</p>}
      </div>
      <Outlet />
    </Page>
  );
}
