import { trackProgress } from '@smi/rules';
import { useQuery } from '@tanstack/react-query';
import { contractsQuery } from '@/lib/contracts';
import { creditedPeriodsQuery } from '@/lib/credited-periods';
import { today } from '@/lib/date';
import { entitlementsQuery } from '@/lib/entitlements';
import { profileQuery } from '@/lib/profile';
import { toCareer } from '@/lib/progress';

/** Counts the hours for the next rights, from everything that was entered. */
export function useProgress() {
  const contracts = useQuery(contractsQuery);
  const periods = useQuery(creditedPeriodsQuery);
  const entitlements = useQuery(entitlementsQuery);
  const profile = useQuery(profileQuery);
  const error = contracts.error ?? periods.error ?? entitlements.error ?? profile.error;
  if (error || !contracts.data || !periods.data || !entitlements.data || !profile.data) {
    return { error, data: undefined };
  }
  const now = today();
  const career = toCareer({
    contracts: contracts.data,
    periods: periods.data,
    entitlements: entitlements.data,
    profile: profile.data,
  });
  /** Rights that the next ones will replace. */
  const latest = entitlements.data[0];
  const progress = trackProgress(now, career, latest?.anniversaryDate ?? null);
  return { error, data: { progress, career, latest, contracts: contracts.data, today: now } };
}

export type ProgressData = NonNullable<ReturnType<typeof useProgress>['data']>;
