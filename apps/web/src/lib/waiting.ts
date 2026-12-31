import {
  paidLeaveMonthly,
  SALARY_WAITING_MONTHS,
  WAITING_PERIOD_DAYS,
  type AllowanceEstimate,
  type WaitingDays,
} from '@smi/rules';
import type { Entitlement } from '@smi/schemas';
import { plural } from '@/lib/payments';

export const formatDays = (count: number) => plural(count, 'jour', 'jours');

/** For example "6 jours par mois pendant 5 mois, puis 2 jours le mois suivant". */
export function describeMonths({ months }: WaitingDays): string | undefined {
  const [first] = months;
  if (first === undefined) return undefined;
  const last = months.at(-1) ?? first;
  const fullMonths = last === first ? months.length : months.length - 1;
  const regular =
    fullMonths === 1
      ? `${formatDays(first)} le premier mois`
      : `${formatDays(first)} par mois pendant ${String(fullMonths)} mois`;
  return last === first ? regular : `${regular}, puis ${formatDays(last)} le mois suivant`;
}

/** Length of the waiting period, which other rights can shorten. */
export const describeWaitingPeriod = (
  { isWaitingPeriodSure }: AllowanceEstimate,
  purpose?: string,
) =>
  [formatDays(WAITING_PERIOD_DAYS), purpose, !isWaitingPeriodSure && 'au plus']
    .filter(Boolean)
    .join(' ');

/** Sums up the days without allowance of the next rights. */
export function describeWaiting(allowance: AllowanceEstimate): string {
  const { paidLeave, salary } = allowance.waiting;
  const period = describeWaitingPeriod(allowance, 'd’attente');
  const spread = [
    paidLeave.total > 0 && `${formatDays(paidLeave.total)} de franchise congés payés`,
    salary.total > 0 && `${formatDays(salary.total)} de franchise salaires`,
  ].filter((part) => part !== false);
  return spread.length === 0
    ? `Jours non indemnisés au début du droit : ${period}.`
    : `Jours non indemnisés au début du droit : ${period}, puis ${spread.join(' et ')}, répartis sur plusieurs mois.`;
}

/** Tells the days that were notified for the rights, one line for each kind that is known. */
export function describeNotified({
  paidLeaveWaitingDays: paidLeave,
  salaryWaitingDays: salary,
}: Pick<Entitlement, 'paidLeaveWaitingDays' | 'salaryWaitingDays'>): string[] {
  const lines: string[] = [];
  if (paidLeave !== null) {
    lines.push(
      paidLeave === 0
        ? 'Franchise congés payés : aucune.'
        : `Franchise congés payés : ${formatDays(paidLeave)}, à raison de ${String(paidLeaveMonthly(paidLeave))} par mois.`,
    );
  }
  if (salary !== null) {
    lines.push(
      salary === 0
        ? 'Franchise salaires : aucune.'
        : salary === 1
          ? 'Franchise salaires : 1 jour, le premier mois.'
          : `Franchise salaires : ${formatDays(salary)}, répartis sur les ${String(SALARY_WAITING_MONTHS)} premiers mois au plus.`,
    );
  }
  return lines;
}
