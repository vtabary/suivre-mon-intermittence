import { addDays, REFERENCE_PERIOD_DAYS, type Progress } from '@smi/rules';
import { countDays, type Entitlement } from '@smi/schemas';
import type { GeneralForecast } from '@/lib/general-end';
import { plural } from '@/lib/payments';
import {
  elapsedPeriod,
  formatDate,
  formatHours,
  totalHours,
  type ElapsedPeriod,
} from '@/lib/progress';
import type { ProgressData } from '@/lib/use-progress';

/** For example "avec vos dates prévues et en attente de signature". */
const nameDates = ({ plannedHours, pendingHours }: Progress) =>
  `vos dates ${[plannedHours > 0 && 'prévues', pendingHours > 0 && 'en attente de signature']
    .filter((name) => name !== false)
    .join(' et ')}`;

/** Title of the gauge: what is still to find. */
export function describeGoal(progress: Progress): string {
  const { requiredHours, doneHours, missingHours } = progress;
  // The unit stays next to the number.
  if (missingHours > 0)
    return `Encore ${formatHours(missingHours).replace(' ', '\u00a0')} à trouver`;
  return doneHours >= requiredHours
    ? `${formatHours(requiredHours)} atteintes`
    : `${formatHours(requiredHours)} atteintes avec ${nameDates(progress)}`;
}

/** Hours that the entered dates lead to. The sentence can go on with a day. */
export function describeLead(progress: Progress): string {
  const total = `${formatHours(totalHours(progress))} sur ${formatHours(progress.requiredHours)}`;
  return progress.plannedHours + progress.pendingHours > 0
    ? `Avec ${nameDates(progress)}, vous serez à ${total}`
    : `Sans nouvelle date, vous resterez à ${total}`;
}

/** Number of days until a date, for example "dans 3 jours". */
export function describeDelay(today: string, date: string): string {
  const left = countDays(today, date) - 1;
  return left === 0 ? 'aujourd’hui' : `dans ${plural(left, 'jour', 'jours')}`;
}

/** Same as the lead, with the anniversary when it is still to come. */
export function describeOutlook({
  progress,
  latest,
  today,
}: Pick<ProgressData, 'progress' | 'latest' | 'today'>): string {
  const lead = describeLead(progress);
  if (!latest || latest.annexe === 'general' || latest.anniversaryDate < today) return `${lead}.`;
  const { anniversaryDate } = latest;
  return `${lead} à votre date anniversaire, le ${formatDate(anniversaryDate)}, ${describeDelay(today, anniversaryDate)}.`;
}

/**
 * Period that the marker shows: until the anniversary, or in the general scheme the days whose hours
 * will count at the expected end. The contract that opened the rights cuts them, as its hours are used.
 */
export function findElapsed(
  latest: Entitlement | undefined,
  forecast: GeneralForecast | undefined,
  today: string,
): ElapsedPeriod | undefined {
  if (!latest || !forecast) return elapsedPeriod(latest, today);
  const { end } = forecast;
  const dayBefore = addDays(end, -REFERENCE_PERIOD_DAYS);
  const { contractEndDate } = latest;
  const period = elapsedPeriod(
    {
      contractEndDate: contractEndDate > dayBefore ? contractEndDate : dayBefore,
      anniversaryDate: end,
    },
    today,
  );
  return period && { ...period, isGeneral: true };
}
