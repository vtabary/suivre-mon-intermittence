import { addDays, estimateGeneralEnd, remainingGeneralDays } from '@smi/rules';
import type { Entitlement } from '@smi/schemas';
import { isGeneral } from '@/lib/entitlements';
import type { ProgressData } from '@/lib/use-progress';

export const generalEndTitle = 'Fin de droits au chômage estimée';

export interface GeneralForecast {
  /** Expected last day of the rights. */
  end: string;
  /** Days left when today starts. */
  remaining: number;
  /** Dates until the end without any gross amount. */
  missingCount: number;
}

/**
 * Follows rights of the general scheme from the days left that were typed, with the wages of every
 * date entered since. Undefined for other rights. Without the daily allowance, the wages cannot be
 * converted into days: nothing is deducted, and the end is the earliest one.
 */
export function forecastGeneral(
  { contracts, today }: Pick<ProgressData, 'contracts' | 'today'>,
  rights: Entitlement | undefined,
): GeneralForecast | undefined {
  if (!rights || !isGeneral(rights)) return undefined;
  const { anniversaryDate, dailyAllowanceCents: daily, remainingOn } = rights;
  const typed = rights.remainingDays ?? 0;
  if (daily === null || remainingOn === null) {
    return { end: anniversaryDate, remaining: typed, missingCount: 0 };
  }
  const wages = contracts.flatMap(({ entries }) => entries);
  const { end, missingCount } = estimateGeneralEnd(remainingOn, typed, daily, wages);
  return {
    end,
    remaining: remainingGeneralDays(addDays(today, -1), remainingOn, typed, daily, wages),
    missingCount,
  };
}
