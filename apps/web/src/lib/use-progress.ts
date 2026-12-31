import { estimateAllowance, trackProgress } from '@smi/rules';
import type { Contract } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { toPaid } from '@/lib/allowance';
import { contractsQuery } from '@/lib/contracts';
import { creditedPeriodsQuery } from '@/lib/credited-periods';
import { today } from '@/lib/date';
import { anniversaryOfRights, entitlementsQuery } from '@/lib/entitlements';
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
  const others = {
    periods: periods.data,
    entitlements: entitlements.data,
    profile: profile.data,
  };
  const career = toCareer({ contracts: contracts.data, ...others });
  /** Rights that the next ones will replace. */
  const latest = entitlements.data[0];
  const anniversary = anniversaryOfRights(latest) ?? null;
  const progress = trackProgress(now, career, anniversary);
  const allowance = estimateAllowance(progress, career, toPaid(contracts.data), profile.data);
  /** Same count with other contracts, to know what a change would bring. */
  const progressWith = (changed: Contract[]) =>
    trackProgress(now, toCareer({ contracts: changed, ...others }), anniversary);
  return {
    error,
    data: {
      progress,
      allowance,
      progressWith,
      career,
      latest,
      contracts: contracts.data,
      profile: profile.data,
      today: now,
    },
  };
}

export type ProgressData = NonNullable<ReturnType<typeof useProgress>['data']>;
