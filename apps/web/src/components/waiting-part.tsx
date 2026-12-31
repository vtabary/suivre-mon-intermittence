import {
  allowanceFormulas,
  PAID_LEAVE,
  SALARY_WAITING_ALLOWANCE,
  SALARY_WAITING_MONTHS,
  WAITING_PERIOD_DAYS,
  type AllowanceEstimate,
} from '@smi/rules';
import { Line, Part } from '@/components/calculation';
import { Hint } from '@/components/hint';
import { formatCents, formatDecimal } from '@/lib/number';
import { plural } from '@/lib/payments';
import { describeMonths, describeWaitingPeriod, formatDays } from '@/lib/waiting';

/** Shows the days without allowance at the start of the next rights. */
export function WaitingPart({ allowance }: { allowance: AllowanceEstimate }) {
  const { annexe, waiting, isWaitingPeriodSure } = allowance;
  const { workedDays, paidLeave, wagesCents, missingCount, salary } = waiting;
  const paidLeaveMonths = describeMonths(paidLeave);
  const salaryMonths = describeMonths(salary);
  return (
    <Part title="Jours non indemnisés au début du droit">
      <Line name="Délai d’attente" value={describeWaitingPeriod(allowance)}>
        <Hint>
          Il s’applique à chaque ouverture de droit, sans dépasser {WAITING_PERIOD_DAYS} jours sur
          douze mois.
          {!isWaitingPeriodSure &&
            ' Il n’y en a donc pas si celui de votre droit précédent a commencé moins de douze mois avant.'}
        </Hint>
      </Line>
      <Line name="Franchise congés payés" value={formatDays(paidLeave.total)}>
        {paidLeaveMonths && <p>{paidLeaveMonths}.</p>}
        <Hint>
          {plural(workedDays, 'jour travaillé', 'jours travaillés')} en annexes 8 et 10 ×{' '}
          {formatDecimal(PAID_LEAVE.earnedDays)} ÷ {PAID_LEAVE.workedDays}, arrondi à l’entier
          inférieur, {PAID_LEAVE.maxDays} jours au plus. Elle retire {PAID_LEAVE.monthlyBelow} jours
          par mois jusqu’à {PAID_LEAVE.limit} jours en tout, {PAID_LEAVE.monthlyAbove} au-delà.
        </Hint>
        <Hint>
          Les jours travaillés sont estimés : chaque date d’un contrat compte pour un jour, et les
          heures qui en couvrent plusieurs sont divisées par {allowanceFormulas[8].dayHours} en
          annexe 8, par {allowanceFormulas[10].dayHours} en annexe 10. France Travail utilise ceux
          de vos attestations d’employeur (AEM).
        </Hint>
      </Line>
      <Line name="Franchise salaires" value={formatDays(salary.total)}>
        {salaryMonths && <p>{salaryMonths}.</p>}
        {missingCount > 0 && (
          <p>
            {plural(missingCount, 'date n’a', 'dates n’ont')} pas de brut, tous régimes confondus :
            cette franchise est peut-être sous-estimée.
          </p>
        )}
        <Hint>
          ({formatCents(wagesCents)} ÷ {formatCents(waiting.monthlySmic)}) × (
          {formatCents(waiting.averageDailyWage)} ÷ (3 × {formatCents(waiting.dailySmic)})) −{' '}
          {SALARY_WAITING_ALLOWANCE}, arrondi à l’entier inférieur : le brut de la période, tous
          régimes confondus, par rapport au SMIC mensuel, puis votre salaire journalier moyen
          (annexe {annexe}) par rapport au SMIC journalier.
        </Hint>
        <Hint>
          Elle est répartie sur les mois du droit, {SALARY_WAITING_MONTHS} au plus, en arrondissant
          à l’entier supérieur.
        </Hint>
      </Line>
      <div className="grid gap-1 py-3">
        <Hint>
          Seuls les jours qui auraient été indemnisés sont retirés : ce qui ne peut pas l’être un
          mois, parce que vous travaillez, passe au mois suivant. S’il en reste à la date
          anniversaire, France Travail demande le remboursement des jours correspondants.
        </Hint>
        <Hint>
          Le différé dû à des indemnités de rupture supérieures au minimum légal, rare en CDD
          d’usage, n’est pas calculé.
        </Hint>
      </div>
    </Part>
  );
}
