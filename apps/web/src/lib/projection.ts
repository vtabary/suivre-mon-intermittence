import {
  addDays,
  projectBenefits,
  type GeneralMonth,
  type GeneralProjection,
  type ProjectedMonth,
  type Projection,
} from '@smi/rules';
import { toPaid } from '@/lib/allowance';
import { nameMonth } from '@/lib/date';
import { currentEntitlement, entitlementsPath, isGeneral } from '@/lib/entitlements';
import { formatCents } from '@/lib/number';
import { plural } from '@/lib/payments';
import type { ProgressData } from '@/lib/use-progress';
import { formatDays } from '@/lib/waiting';

/** Over the page of the rights. */
export const projectionPath = `${entitlementsPath}/mensualites`;
/** The same, over the home page. */
export const homeProjectionPath = '/mensualites';

type ProjectionData = Pick<ProgressData, 'latest' | 'contracts' | 'career' | 'profile' | 'today'>;

/**
 * Projects the rights that run in annexe 8 or 10. Undefined without any, or without their daily
 * allowance.
 */
export function projectCurrent({
  latest,
  contracts,
  career,
  profile,
  today,
}: ProjectionData): Projection | undefined {
  const current = latest && currentEntitlement([latest], today);
  if (!current || isGeneral(current) || current.dailyAllowanceCents === null) return undefined;
  return projectBenefits(
    {
      annexe: current.annexe === '8' ? 8 : 10,
      start: addDays(current.contractEndDate, 1),
      end: current.anniversaryDate,
      dailyCents: current.dailyAllowanceCents,
      paidLeaveDays: current.paidLeaveWaitingDays ?? 0,
      salaryDays: current.salaryWaitingDays ?? 0,
    },
    toPaid(contracts),
    career.absences ?? [],
    profile,
  );
}

export const findThisMonth = (
  { months }: Projection | GeneralProjection,
  today: string,
): ProjectedMonth | GeneralMonth | undefined => months.find(({ month }) => today.startsWith(month));

/** For example "Estimation pour décembre : 16 jours indemnisés, 850,00 € net." */
export function describeThisMonth(
  projection: Projection | GeneralProjection,
  today: string,
): string | undefined {
  const month = findThisMonth(projection, today);
  if (!month) return undefined;
  const amount =
    month.paidDays === 0 ? 'aucun jour indemnisé' : `${describePaid(month)}, avant impôt`;
  return `Estimation pour ${nameMonth(month.month)} : ${amount}.`;
}

const describePaid = ({ paidDays, netCents }: ProjectedMonth | GeneralMonth) =>
  `${plural(paidDays, 'jour indemnisé', 'jours indemnisés')}, ${formatCents(netCents)} net`;

/** Tells which days could not be withheld by the end of the rights. Undefined without any. */
export function describeLeft({ left }: Projection): string | undefined {
  const count = left.paidLeave + left.salary;
  if (count === 0) return undefined;
  return `${formatDays(count)} de franchise ne ${count > 1 ? 'pourraient' : 'pourrait'} pas être ${count > 1 ? 'retirés' : 'retiré'} avant la date anniversaire : France Travail demanderait le remboursement des jours correspondants.`;
}
