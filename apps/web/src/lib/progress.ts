import {
  DAILY_CACHET_HOURS,
  daysInPeriod,
  EXTENSION_DAYS,
  EXTENSION_HOURS,
  REFERENCE_PERIOD_DAYS,
  REQUIRED_HOURS,
  roundHours,
  type Career,
  type HoursCount,
  type MonthHours,
  type Period,
  type Progress,
  type RightsSearch,
} from '@smi/rules';
import {
  countDays,
  type Contract,
  type CreditedPeriod,
  type Entitlement,
  type Profile,
} from '@smi/schemas';
import { addMonths } from '@/lib/calendar';
import { formatPeriod } from '@/lib/date';
import { formatDecimal } from '@/lib/number';
import { plural } from '@/lib/payments';

interface CareerData {
  contracts: Contract[];
  periods: CreditedPeriod[];
  entitlements: Entitlement[];
  profile: Profile;
}

/** Gives the rules what was entered. The contracts of the general scheme do not count. */
export function toCareer({ contracts, periods, entitlements, profile }: CareerData): Career {
  const openingsOf = (isKept: (annexe: Entitlement['annexe']) => boolean) =>
    entitlements
      .filter(({ annexe }) => isKept(annexe))
      .map(({ contractEndDate }) => contractEndDate);
  const career: Required<Career> = {
    works: [],
    contracts: [],
    teaching: [],
    trainings: [],
    absences: [],
    openings: openingsOf((annexe) => annexe !== 'general'),
    generalOpenings: openingsOf((annexe) => annexe === 'general'),
    birthDate: profile.birthDate,
  };

  for (const { annexe, employerId, status, startDate, endDate, entries } of contracts) {
    if (annexe === 'general') continue;
    if (annexe !== 'teaching') career.contracts.push({ start: startDate, end: endDate });
    for (const { date, hours } of entries) {
      const day = { date, contractEnd: endDate, isPending: status === 'pending' };
      if (annexe === 'teaching') {
        career.teaching.push({ ...day, hours: hours ?? 0 });
      } else if (hours === null) {
        // Only a cachet of annexe 10 has no hours of its own.
        career.works.push({ ...day, employerId, annexe: 10, basis: 'day' });
      } else {
        const own = annexe === '8' ? 8 : 10;
        career.works.push({ ...day, employerId, annexe: own, basis: 'hours', hours });
      }
    }
  }
  for (const { kind, startDate: start, endDate: end, hours } of periods) {
    if (kind === 'training') career.trainings.push({ start, end, hours: hours ?? 0 });
    else career.absences.push({ kind, start, end });
  }
  return career;
}

export const formatHours = (hours: number) => `${formatDecimal(hours)} h`;
export const formatDate = (date: string) => formatPeriod(date, date);

const neutralizedCount = ({ start, end, neutralizedDays }: Period, month = '') =>
  [...(neutralizedDays ?? [])].filter((day) => day >= start && day <= end && day.startsWith(month))
    .length;

/** Tells why the hours are searched over these days. */
export function explainPeriod({ period, requiredHours }: RightsSearch, openings: string[]) {
  const steps = (requiredHours - REQUIRED_HOURS) / EXTENSION_HOURS;
  const sickDays = neutralizedCount(period);
  const isCut = openings.some((opening) => countDays(opening, period.start) === 2);
  return [
    `Elle se termine à la fin d’un contrat d’annexe 8 ou 10 et couvre ${String(REFERENCE_PERIOD_DAYS)} jours au plus, sauf exception ci-dessous.`,
    isCut &&
      'Elle commence au lendemain de la fin de contrat retenue pour votre droit précédent : les heures déjà utilisées ne comptent plus.',
    sickDays > 0 &&
      `Elle est allongée par ${plural(sickDays, 'jour', 'jours')} de maladie entre deux contrats.`,
    steps > 0 &&
      `Elle est allongée de ${String(steps * EXTENSION_DAYS)} jours au plus, car il manquait des heures : ${formatHours(requiredHours)} sont exigées au lieu de ${String(REQUIRED_HOURS)}.`,
  ].filter((line) => line !== false);
}

/** Tells why the cap of a month differs from the usual one, and what the cap leaves out. */
export function explainMonth(
  { month, workedHours, cap, wholeMonthCap, hours }: MonthHours,
  period: Period,
  { capAnnexe }: Pick<HoursCount, 'capAnnexe'>,
): string[] {
  const lines: string[] = [];
  if (cap !== wholeMonthCap) {
    const { count } = daysInPeriod(month, period);
    const sickDays = neutralizedCount(period, month);
    const isWhole = (bounds: Period) => daysInPeriod(month, bounds).isWholeMonth;
    const reasons = [
      !isWhole({ start: period.start, end: `${month}-31` }) &&
        `la période commence le ${formatDate(period.start)}`,
      !isWhole({ start: `${month}-01`, end: period.end }) &&
        `la période s’arrête le ${formatDate(period.end)}`,
      sickDays > 0 &&
        `${plural(sickDays, 'jour', 'jours')} de maladie entre deux contrats ${sickDays > 1 ? 'sont retirés' : 'est retiré'}`,
    ]
      .filter((reason) => reason !== false)
      .join(', ');
    const covered = plural(count, 'jour couvert', 'jours couverts');
    const isCachets = capAnnexe === 10;
    const whole = isCachets ? wholeMonthCap / DAILY_CACHET_HOURS : wholeMonthCap;
    const reduced = isCachets
      ? `${plural(cap / DAILY_CACHET_HOURS, 'cachet', 'cachets')} (${formatHours(cap)})`
      : formatHours(cap);
    const wholeText = isCachets ? String(whole) : formatHours(whole);
    const exact = formatDecimal((whole * count) / 20.8);
    const rounding = isCachets ? `, arrondi à ${String(cap / DAILY_CACHET_HOURS)}` : '';
    lines.push(
      `${reasons.charAt(0).toUpperCase()}${reasons.slice(1)} : ${covered}, donc ${reduced} au plus au lieu de ${wholeText}.`,
      `Calcul : ${formatDecimal(whole)} ÷ 20,8 × ${plural(count, 'jour', 'jours')} = ${exact}${rounding}.`,
    );
  }
  if (workedHours > hours) {
    lines.push(`${formatHours(workedHours - hours)} au-delà du plafond ne comptent pas.`);
  }
  return lines;
}

export interface AnnexeForecast {
  /** Dates on which it is based. */
  basis: string;
  /** Null when both annexes have as many hours. */
  annexe: HoursCount['annexe'];
  /** Hours of each annexe, under its own caps. */
  hoursByAnnexe: HoursCount['hoursByAnnexe'];
}

/**
 * Annexe of the next rights: from the dates done, then with the planned ones when they change it.
 * Empty without any hour of work.
 */
export function forecastAnnexe({ search, doneCount }: Progress): AnnexeForecast[] {
  const hasWork = (count: HoursCount) => count.hoursByAnnexe[8] + count.hoursByAnnexe[10] > 0;
  const forecast = (basis: string, { annexe, hoursByAnnexe }: HoursCount): AnnexeForecast => ({
    basis,
    annexe,
    hoursByAnnexe,
  });
  if (!search || !doneCount || !hasWork(search.count)) return [];
  const all = forecast('Selon les dates faites et prévues', search.count);
  if (!hasWork(doneCount)) return [all];
  const done = forecast('Selon les dates faites', doneCount);
  if (done.annexe !== all.annexe) return [done, all];
  const isSame = ([8, 10] as const).every(
    (annexe) => done.hoursByAnnexe[annexe] === all.hoursByAnnexe[annexe],
  );
  return [isSame ? done : all];
}

/** Over the home page. */
export const progressDetailPath = '/calcul';

export const progressTitle = 'Vos heures pour le prochain droit';
export const progressDisclaimer =
  'Calcul à titre indicatif, non validé par les services de France Travail : seul France Travail fait foi.';

/** Hours at the examination, once all the planned work is done and signed. */
export const totalHours = ({
  doneHours,
  plannedHours,
  pendingHours,
}: Pick<Progress, 'doneHours' | 'plannedHours' | 'pendingHours'>) =>
  roundHours(doneHours + plannedHours + pendingHours);

/** Sums up the hours, and what is still to find. */
export function describeProgress(progress: Progress): string {
  const { requiredHours, missingHours } = progress;
  const total = `${formatHours(totalHours(progress))} sur ${formatHours(requiredHours)} exigées.`;
  if (missingHours === 0) return total;
  const cachets = plural(Math.ceil(missingHours / DAILY_CACHET_HOURS), 'cachet', 'cachets');
  return `${total} Il reste à trouver ${formatHours(missingHours)}, soit ${cachets} de ${String(DAILY_CACHET_HOURS)} h, hors plafonds mensuels.`;
}

/** Percentages of the required hours, which the bar cannot exceed. */
export function meterShares(
  progress: Pick<Progress, 'requiredHours' | 'doneHours' | 'plannedHours' | 'pendingHours'>,
) {
  const { requiredHours, doneHours, plannedHours } = progress;
  const share = (hours: number) => (Math.min(hours, requiredHours) / requiredHours) * 100;
  const done = share(doneHours);
  const signed = share(doneHours + plannedHours);
  return { done, planned: signed - done, pending: share(totalHours(progress)) - signed };
}

/** How far the current rights are from their anniversary, or from their expected end. */
export interface ElapsedPeriod {
  /** Days that are over. The current one is not. */
  days: number;
  totalDays: number;
  /** Percentage of the period. */
  share: number;
  /** The period is the one whose hours count at the end of rights of the general scheme. */
  isGeneral?: boolean;
}

/**
 * Measures the period between the contract that opened the rights and their anniversary. Returns
 * undefined without rights, or once they are over: nothing sets the end of the period.
 */
export function elapsedPeriod(
  rights: Pick<Entitlement, 'contractEndDate' | 'anniversaryDate'> | undefined,
  today: string,
): ElapsedPeriod | undefined {
  if (!rights || rights.anniversaryDate < today) return undefined;
  // The period starts the day after the end of the contract.
  const totalDays = countDays(rights.contractEndDate, rights.anniversaryDate) - 1;
  if (totalDays <= 0) return undefined;
  const days = Math.max(countDays(rights.contractEndDate, today) - 2, 0);
  return { days, totalDays, share: (days / totalDays) * 100 };
}

/**
 * Compares the hours done with those of a steady pace. In the general scheme, the hours
 * done can be older than the period, so they are not compared.
 */
export function describeElapsed(
  { days, totalDays, share, isGeneral }: ElapsedPeriod,
  { requiredHours, doneHours }: Progress,
): string {
  const over = `${plural(days, 'jour', 'jours')} sur ${String(totalDays)}`;
  if (isGeneral) {
    return `${String(Math.floor(share))} % de la période qui comptera à la fin estimée de votre droit au chômage est passée (${over}) : seules les heures des ${String(REFERENCE_PERIOD_DAYS)} derniers jours seront retenues.`;
  }
  const expected = Math.round((requiredHours * share) / 100);
  return `${String(Math.floor(share))} % de la période avant la date anniversaire est passée (${over}). À un rythme régulier, ${formatHours(expected)} seraient déjà faites : vous en avez ${formatHours(doneHours)}.`;
}

export interface MonthlyHours {
  month: string;
  done: number;
  /** Under signed contracts. */
  planned: number;
  /** Planned under contracts that are not signed yet. */
  pending: number;
}

export const totalOfMonth = ({ done, planned, pending }: MonthlyHours) =>
  roundHours(done + planned + pending);

/** Hours of work kept each month, from the first month with work to the last. */
export function monthlyHours({ search, doneCount, signedCount }: Progress): MonthlyHours[] {
  const months = search?.count.months ?? [];
  const last = months.at(-1)?.month ?? '';
  const hoursOf = (count: HoursCount | null | undefined, month: string) =>
    count?.months.find((one) => one.month === month)?.hours ?? 0;
  const result: MonthlyHours[] = [];
  let month = months[0]?.month;
  while (month !== undefined && month <= last) {
    const total = hoursOf(search?.count, month);
    const done = Math.min(hoursOf(doneCount, month), total);
    const signed = Math.max(Math.min(hoursOf(signedCount, month), total), done);
    result.push({
      month,
      done,
      planned: roundHours(signed - done),
      pending: roundHours(total - signed),
    });
    month = addMonths(month, 1);
  }
  return result;
}
