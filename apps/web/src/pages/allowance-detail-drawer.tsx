import {
  allowanceFormulas,
  CRDS_RATE,
  CSG_RATES,
  LAST_KNOWN_YEAR,
  LOCAL_SCHEME_RATE,
  MINIMAL_ALLOWANCE,
  PENSION_RATE,
  TAXED_SHARE,
  type AllowanceEstimate,
  type AllowanceFormula,
  type Period,
} from '@smi/rules';
import type { ReactNode } from 'react';
import { FormDrawer } from '@/components/form-drawer';
import { FormError } from '@/components/form';
import { Hint } from '@/components/hint';
import { Loading } from '@/layout/loading';
import { describeLimit, describeMissing, hasSalary, isLengthened } from '@/lib/allowance';
import { describeError } from '@/lib/api';
import { formatPeriod } from '@/lib/date';
import { formatCents, formatDecimal } from '@/lib/number';
import { plural } from '@/lib/payments';
import { formatHours, progressDisclaimer } from '@/lib/progress';
import { useProgress } from '@/lib/use-progress';

/** Shows how the allowance is calculated, over the home page. */
export function AllowanceDetailDrawer() {
  const { data, error } = useProgress();
  const allowance = data?.allowance;
  const period = data?.progress.search?.period;
  return (
    <FormDrawer title="Calcul de l’allocation" parent="/">
      {() =>
        data ? (
          allowance && period && hasSalary(allowance.salary) ? (
            <Detail allowance={allowance} period={period} />
          ) : (
            <p>Indiquez le brut de vos contrats d’annexe 8 ou 10 pour estimer l’allocation.</p>
          )
        ) : error ? (
          <FormError>{describeError(error)}</FormError>
        ) : (
          <Loading />
        )
      }
    </FormDrawer>
  );
}

const formatRate = (rate: number) => `${formatDecimal(rate * 100)} %`;
const minimal = formatCents(MINIMAL_ALLOWANCE);

interface DetailProps {
  allowance: AllowanceEstimate;
  period: Period;
}

function Detail({ allowance, period }: DetailProps) {
  const { annexe, isTied, salary, hours, requiredHours, daily, pension, grossCents } = allowance;
  const { threshold, csg, crds, localScheme, netCents } = allowance.deductions;
  const formula = allowanceFormulas[annexe];
  const missing = describeMissing(salary);
  const limit = describeLimit(allowance);
  const lengthened = isLengthened(allowance);
  return (
    <div className="grid gap-6 text-sm">
      <p className="text-muted-foreground">
        Période de référence : {formatPeriod(period.start, period.end)}, dates prévues comprises,
        signées ou non. Calcul de l’annexe {annexe}.
      </p>
      {isTied && (
        <Hint>
          Les annexes 8 et 10 comptent autant d’heures, et la règle ne dit pas laquelle retenir :
          l’autre donnerait un montant différent. Demandez à France Travail.
        </Hint>
      )}

      <Part title="Ce qui est pris en compte">
        <Line name="Salaire de référence" value={formatCents(salary.cents)}>
          <Hint>
            Le brut de vos contrats d’annexe 8 et 10 terminés dans la période, avant abattement pour
            frais professionnels. L’enseignement n’en fait pas partie.
          </Hint>
          {missing && <p>{missing}</p>}
          {salary.cappedCents < salary.declaredCents && (
            <Hint>
              {formatCents(salary.declaredCents)} saisis : le brut d’un contrat est limité au
              plafond des cotisations chômage, selon sa durée. Au-delà, il ne compte pas.
            </Hint>
          )}
          {salary.absenceDays > 0 && (
            <Hint>
              Maternité, adoption ou affection de longue durée hors contrat :{' '}
              {plural(salary.absenceDays, 'jour est retiré', 'jours sont retirés')} de la moyenne.
              Calcul : {formatCents(salary.cappedCents)} ÷ ({salary.periodDays} −{' '}
              {salary.absenceDays}) × {salary.periodDays}.
            </Hint>
          )}
        </Line>
        <Line name="Heures" value={formatHours(hours)}>
          <Hint>
            Travail et absences, après les plafonds mensuels. L’enseignement et les formations
            aident à ouvrir le droit, mais n’augmentent pas l’allocation.
          </Hint>
        </Line>
      </Part>

      <Part title="Allocation de base">
        <Line name="A, selon le salaire" value={formatCents(daily.salaryPart)}>
          <Hint>
            {minimal} × ({describeShares(formula.salary, 'du salaire', formatCents)}) ÷{' '}
            {formatDecimal(daily.salaryDivisor / 100)}.
          </Hint>
        </Line>
        <Line name="B, selon les heures" value={formatCents(daily.hoursPart)}>
          <Hint>
            {minimal} × ({describeShares(formula.hours, 'des heures', formatHours)}) ÷{' '}
            {requiredHours}.
          </Hint>
        </Line>
        <Line name="C, part fixe" value={formatCents(daily.fixedPart)}>
          <Hint>
            {minimal} × {formatDecimal(formula.fixed)}. {minimal} est l’« allocation journalière
            minimale », qui sert au calcul sans être un montant garanti.
          </Hint>
        </Line>
        {lengthened && (
          <Hint>
            La période est allongée : A est divisé par les {requiredHours} h exigées × le SMIC
            horaire, et B par ces {requiredHours} h, au lieu de 5 000 et 507.
          </Hint>
        )}
        <Line name="Total" value={formatCents(daily.cents)} isTotal>
          {limit && <p>{limit}</p>}
          <Hint>
            Au moins {formatCents(daily.floor)} en annexe {annexe}, et au plus{' '}
            {formatCents(daily.ceiling)}, soit 34,4 % du plafond journalier des cotisations.
          </Hint>
        </Line>
      </Part>

      <Part title="Du brut au net">
        <Line name="Retraite complémentaire" value={formatDeduction(pension)}>
          <Hint>
            {formatRate(PENSION_RATE)} du salaire journalier moyen, pour des journées de{' '}
            {formula.dayHours} h. Elle ne peut pas faire descendre l’allocation sous {minimal}.
          </Hint>
        </Line>
        <Line name="Allocation brute" value={formatCents(grossCents)} isTotal />
        <Line name="CSG" value={formatDeduction(csg)}>
          <Hint>
            {formatRate(CSG_RATES.standard)}, {formatRate(CSG_RATES.reduced)} ou exonération, selon
            le choix fait dans vos réglages, sur {formatRate(TAXED_SHARE)} du brut.
          </Hint>
        </Line>
        <Line name="CRDS" value={formatDeduction(crds)}>
          <Hint>{formatRate(CRDS_RATE)}, sauf en cas d’exonération de CSG.</Hint>
        </Line>
        {localScheme > 0 && (
          <Line name="Régime local d’Alsace-Moselle" value={formatDeduction(localScheme)}>
            <Hint>{formatRate(LOCAL_SCHEME_RATE)}, sur la même part du brut.</Hint>
          </Line>
        )}
        <Line name="Allocation nette" value={formatCents(netCents)} isTotal>
          <Hint>
            Par jour indemnisé, avant impôt sur le revenu. La CSG, la CRDS et le régime local ne
            peuvent pas faire descendre l’allocation sous {formatCents(threshold)}, soit le SMIC
            journalier : ils sont réduits ou supprimés s’il le faut.
          </Hint>
        </Line>
      </Part>

      <div className="grid gap-1">
        {allowance.isProjected && (
          <p>
            Les montants postérieurs à {LAST_KNOWN_YEAR} ne sont pas encore connus : les derniers
            publiés sont utilisés.
          </p>
        )}
        <Hint>
          Les pensions d’invalidité et de retraite, qui peuvent être déduites, ne sont pas prises en
          compte. Des centimes d’écart sont possibles, selon les arrondis.
        </Hint>
        <p className="text-muted-foreground">{progressDisclaimer}</p>
      </div>
    </div>
  );
}

const formatDeduction = (cents: number) =>
  cents === 0 ? formatCents(0) : `− ${formatCents(cents)}`;

/** For example "42 % du salaire jusqu’à 14 400,00 € + 5 % au-delà". */
const describeShares = (
  { limit, below, above }: AllowanceFormula['salary'],
  noun: string,
  format: (value: number) => string,
) => `${formatRate(below)} ${noun} jusqu’à ${format(limit)} + ${formatRate(above)} au-delà`;

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h3 className="mb-1 text-base font-bold">{title}</h3>
      <div className="divide-y">{children}</div>
    </section>
  );
}

interface LineProps {
  name: string;
  value: string;
  isTotal?: boolean;
  children?: ReactNode;
}

function Line({ name, value, isTotal = false, children }: LineProps) {
  return (
    <div className="grid gap-1 py-3">
      <p
        className={
          isTotal
            ? 'flex justify-between gap-4 font-bold'
            : 'flex justify-between gap-4 font-medium'
        }
      >
        <span>{name}</span>
        <span className="shrink-0">{value}</span>
      </p>
      {children}
    </div>
  );
}
