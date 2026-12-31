import {
  DAILY_CACHET_HOURS,
  INCOME_CEILING_SHARE,
  workRules,
  type Annexe,
  type ProjectedMonth,
} from '@smi/rules';
import { Line } from '@/components/calculation';
import { Hint } from '@/components/hint';
import { formatCents, formatDecimal } from '@/lib/number';
import { plural } from '@/lib/payments';
import { formatHours } from '@/lib/progress';
import { formatDays } from '@/lib/waiting';

const formatTaken = (count: number) => (count === 0 ? formatDays(0) : `− ${formatDays(count)}`);

interface ProjectedMonthDetailProps {
  month: ProjectedMonth;
  annexe: Annexe;
  dailyCents: number;
}

/** Shows how the allowance of a month is calculated. */
export function ProjectedMonthDetail({ month, annexe, dailyCents }: ProjectedMonthDetailProps) {
  const { days, absenceDays, hours, wagesCents, missingCount, ceilingCents, withheld } = month;
  const { dayHours, coefficient, maxDays } = workRules[annexe];
  const { isCapped, isOverWorkLimit, workDays, daysAfterWork, payableDays, payableCents } = month;
  return (
    <div className="divide-y">
      <Line name="Jours du mois compris dans le droit" value={formatDays(days)} />
      {absenceDays > 0 && (
        <Line name="Absences" value={formatTaken(absenceDays)}>
          <Hint>Maladie, maternité… : la sécurité sociale les indemnise à la place.</Hint>
        </Line>
      )}
      {hours > 0 && (
        <Line name="Travail" value={formatTaken(workDays)}>
          <Hint>
            {isOverWorkLimit
              ? `${formatHours(hours)}, soit ${String(maxDays)} journées de ${String(dayHours)} h ou plus : rien n’est versé pour ce mois.`
              : `${formatHours(hours)} ÷ ${String(dayHours)} × ${formatDecimal(coefficient)} = ${formatDecimal((hours / dayHours) * coefficient)}, arrondi à l’entier inférieur, sans dépasser les jours du mois. Un cachet compte pour ${String(DAILY_CACHET_HOURS)} h.`}
          </Hint>
        </Line>
      )}
      {missingCount > 0 && (
        <p className="py-3">
          {plural(missingCount, 'date n’a', 'dates n’ont')} pas de brut et{' '}
          {missingCount > 1 ? 'comptent' : 'compte'} pour 0 € : le plafond de cumul est peut-être
          atteint sans que cela se voie ici.
        </p>
      )}
      {isCapped && daysAfterWork > 0 && (
        <Line name="Plafond de cumul" value={formatTaken(daysAfterWork - payableDays)}>
          <Hint>
            {formatCents(wagesCents)} de salaires bruts + {formatCents(daysAfterWork * dailyCents)}{' '}
            d’allocation dépassent {formatCents(ceilingCents)}, soit{' '}
            {formatDecimal(INCOME_CEILING_SHARE * 100)} % du plafond mensuel de la sécurité sociale.{' '}
            {payableDays === 0
              ? 'Les salaires suffisent à l’atteindre : rien n’est versé.'
              : `L’allocation est limitée à la différence, ${formatCents(payableCents)}, soit ${formatDays(payableDays)} en arrondissant à l’entier supérieur.`}
          </Hint>
        </Line>
      )}
      {withheld.waitingPeriod > 0 && (
        <Line name="Délai d’attente" value={formatTaken(withheld.waitingPeriod)} />
      )}
      {withheld.paidLeave > 0 && (
        <Line name="Franchise congés payés" value={formatTaken(withheld.paidLeave)} />
      )}
      {withheld.salary > 0 && (
        <Line name="Franchise salaires" value={formatTaken(withheld.salary)} />
      )}
      <Line name="Jours indemnisés" value={formatDays(month.paidDays)} isTotal />
      <Line name="Allocation brute" value={formatCents(month.grossCents)} />
      <Line name="Allocation nette" value={formatCents(month.netCents)} isTotal />
    </div>
  );
}
