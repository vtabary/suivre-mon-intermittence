import { useQuery } from '@tanstack/react-query';
import { Outlet } from 'react-router';
import { CreditedPeriodList } from '@/components/credited-period-list';
import { EntitlementList } from '@/components/entitlement-list';
import { CurrentEntitlementPanel, MissingEntitlementPanel } from '@/components/entitlement-panel';
import { EntitlementRules } from '@/components/entitlement-rules';
import { GeneralEntitlementPanel } from '@/components/general-entitlement-panel';
import { FormError } from '@/components/form';
import { Loading } from '@/layout/loading';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { creditedPeriodsQuery } from '@/lib/credited-periods';
import { today } from '@/lib/date';
import { currentEntitlement, entitlementsQuery, isGeneral } from '@/lib/entitlements';
import { projectCurrent } from '@/lib/projection';
import { useProgress } from '@/lib/use-progress';

/** Rights already opened, and what counts for the next ones without being work. */
export function EntitlementsPage() {
  const { data: entitlements, error: entitlementsError } = useQuery(entitlementsQuery);
  const { data: periods, error: periodsError } = useQuery(creditedPeriodsQuery);
  const { data: progressData } = useProgress();
  const error = entitlementsError ?? periodsError;
  const now = today();
  const current = entitlements && currentEntitlement(entitlements, now);
  return (
    <Page title="Droits et absences">
      {error && <FormError>{describeError(error)}</FormError>}
      {!entitlements || !periods ? (
        !error && <Loading />
      ) : (
        <div className="grid gap-6.5">
          {current && isGeneral(current) ? (
            <GeneralEntitlementPanel entitlement={current} data={progressData} />
          ) : current ? (
            <CurrentEntitlementPanel
              entitlement={current}
              today={now}
              examination={progressData?.progress.examination}
              projection={progressData && projectCurrent(progressData)}
            />
          ) : (
            <MissingEntitlementPanel latest={entitlements[0]} />
          )}
          <div className="grid grid-cols-1 items-start gap-x-12 gap-y-9 xl:grid-cols-2">
            <div className="grid grid-cols-1 gap-9">
              <EntitlementList entitlements={entitlements} current={current} />
              <CreditedPeriodList periods={periods} latest={entitlements[0]} />
            </div>
            <EntitlementRules />
          </div>
        </div>
      )}
      <Outlet />
    </Page>
  );
}
