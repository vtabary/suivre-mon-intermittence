import {
  GENERAL_MONTH_DAYS,
  GENERAL_WAGE_SHARE,
  LAST_KNOWN_YEAR,
  type GeneralMonth,
  type GeneralProjection,
} from '@smi/rules';
import type { Entitlement } from '@smi/schemas';
import { Line } from '@/components/calculation';
import { Hint } from '@/components/hint';
import { MonthList } from '@/components/month-list';
import { formatCents, formatDecimal } from '@/lib/number';
import { plural } from '@/lib/payments';
import { formatDate, progressDisclaimer } from '@/lib/progress';
import { formatDays } from '@/lib/waiting';

interface GeneralProjectionDetailProps {
  projection: GeneralProjection;
  entitlement: Entitlement;
  /** Expected last day of the rights. */
  end: string;
  today: string;
}

/** What each month of rights of the general scheme should pay, with its limits. */
export function GeneralProjectionDetail({
  projection,
  entitlement,
  end,
  today,
}: GeneralProjectionDetailProps) {
  const dailyCents = entitlement.dailyAllowanceCents ?? 0;
  return (
    <div className="grid gap-5 text-sm">
      <p className="text-muted-foreground">
        Droit au chômage jusqu’au {formatDate(end)} environ, à {formatCents(dailyCents)} brut par
        jour. Toutes vos dates faites et prévues comptent, signées ou non, quel que soit leur
        régime.
      </p>
      <MonthList
        months={projection.months}
        today={today}
        renderDetail={(month) => <MonthDetail month={month} dailyCents={dailyCents} />}
      />
      {projection.isProjected && (
        <p>
          Les montants postérieurs à {LAST_KNOWN_YEAR} ne sont pas encore connus : les derniers
          publiés sont utilisés.
        </p>
      )}
      <div className="grid gap-1.5">
        <Hint>
          Un mois complet verse {GENERAL_MONTH_DAYS} jours, quelle que soit sa longueur. Les jours
          retirés par vos salaires ne sont pas perdus : ils repoussent la fin du droit.
        </Hint>
        <Hint>
          L’allocation et les salaires d’un mois ne peuvent pas dépasser ensemble votre ancien
          salaire mensuel. L’application ne le connaît pas : un mois bien payé est peut-être
          surestimé.
        </Hint>
        <Hint>
          Les absences indemnisées par la sécurité sociale, les jours d’attente au début du droit et
          la baisse des allocations élevées après plusieurs mois ne sont pas pris en compte.
        </Hint>
        <Hint>
          Net avant impôt sur le revenu : la CSG, la CRDS et le régime local sont déduits selon vos
          réglages. Le brut de votre notification est supposé déjà diminué de la retraite
          complémentaire.
        </Hint>
        <Hint>
          Le versement réel dépend de votre actualisation et des attestations de vos employeurs. Il
          est provisoire tant qu’elles manquent.
        </Hint>
      </div>
      <p className="text-muted-foreground">{progressDisclaimer}</p>
    </div>
  );
}

function MonthDetail({ month, dailyCents }: { month: GeneralMonth; dailyCents: number }) {
  const { days, unpaidDays, wagesCents, missingCount, paidDays, grossCents, netCents } = month;
  return (
    <div className="divide-y">
      <Line name="Jours du mois compris dans le droit" value={formatDays(days)} />
      {wagesCents > 0 && (
        <Line
          name="Salaires"
          value={unpaidDays === 0 ? formatDays(0) : `− ${formatDays(unpaidDays)}`}
        >
          <Hint>
            {formatDecimal(GENERAL_WAGE_SHARE * 100)} % de {formatCents(wagesCents)} bruts, soit{' '}
            {formatCents(wagesCents * GENERAL_WAGE_SHARE)}, ÷ {formatCents(dailyCents)} par jour,
            arrondi au jour le plus proche
            {paidDays === 0 && ' : rien n’est versé pour ce mois'}.
          </Hint>
        </Line>
      )}
      {missingCount > 0 && (
        <p className="py-3">
          {plural(missingCount, 'date n’a', 'dates n’ont')} pas de brut et{' '}
          {missingCount > 1 ? 'comptent' : 'compte'} pour 0 € : l’allocation de ce mois est
          peut-être surestimée.
        </p>
      )}
      <Line name="Jours indemnisés" value={formatDays(paidDays)} isTotal />
      <Line name="Allocation brute" value={formatCents(grossCents)} />
      <Line name="Allocation nette" value={formatCents(netCents)} isTotal />
    </div>
  );
}
