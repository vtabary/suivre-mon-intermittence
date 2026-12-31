import { countDays, type Entitlement } from '@smi/schemas';
import {
  DailyAllowance,
  ElapsedBar,
  Panel,
  PanelLink,
  titleClass,
} from '@/components/entitlement-panel';
import { formatLongDate } from '@/lib/date';
import { entitlementsPath, isOutdated } from '@/lib/entitlements';
import { forecastGeneral, projectGeneral } from '@/lib/general-end';
import { describeOption, optionOf } from '@/lib/option';
import { plural } from '@/lib/payments';
import { formatDate } from '@/lib/progress';
import { describeThisMonth, projectionPath } from '@/lib/projection';
import type { ProgressData } from '@/lib/use-progress';

interface GeneralEntitlementPanelProps {
  entitlement: Entitlement;
  /** Missing until everything is known. */
  data: ProgressData | undefined;
}

/**
 * Rights that run in the general scheme, with the time that they still have and the day on which they
 * can be given up. The rules next to it explain the calculations.
 */
export function GeneralEntitlementPanel({ entitlement, data }: GeneralEntitlementPanelProps) {
  const projection = data && projectGeneral(data);
  return (
    <Panel label="Droit en cours">
      {data && <Forecast entitlement={entitlement} data={data} />}
      <div className="flex flex-wrap gap-2.5">
        {projection && <PanelLink to={projectionPath}>Voir l’allocation mois par mois</PanelLink>}
        <PanelLink to={`${entitlementsPath}/${entitlement.id}`}>Modifier ce droit</PanelLink>
      </div>
    </Panel>
  );
}

function Forecast({ entitlement, data }: { entitlement: Entitlement; data: ProgressData }) {
  const forecast = forecastGeneral(data, entitlement);
  if (!forecast) return null;
  const { today } = data;
  const { contractEndDate, dailyAllowanceCents } = entitlement;
  const { end, remaining, missingCount } = forecast;
  const projection = projectGeneral(data);
  const thisMonth = projection && describeThisMonth(projection, today);
  const option = describeOption(optionOf(data, entitlement), data);
  // The end of the contract is the day before the first one of the rights.
  const total = Math.max(countDays(contractEndDate, end) - 1, 1);
  const elapsed = Math.min(Math.max(countDays(contractEndDate, today) - 1, 0), total);
  const warnings = [
    isOutdated(entitlement, today) &&
      'Vos jours restants ne sont peut-être plus à jour : vérifiez-les sur votre espace France Travail.',
    dailyAllowanceCents === null &&
      'Indiquez votre allocation journalière pour tenir compte de vos jours travaillés et estimer chaque mois.',
    missingCount > 0 &&
      `${plural(missingCount, 'date n’a', 'dates n’ont')} pas de brut : la fin de droits est peut-être plus tardive.`,
  ].filter((line) => line !== false);
  return (
    <>
      <div className="flex flex-col justify-between gap-4 md:flex-row">
        <div>
          <p className="text-panel-foreground">Droit en cours, chômage (régime général)</p>
          <h2 className={titleClass}>Jusqu’au {formatLongDate(end)} environ</h2>
        </div>
        {dailyAllowanceCents !== null && <DailyAllowance cents={dailyAllowanceCents} />}
      </div>
      <div>
        <ElapsedBar elapsed={elapsed} total={total} />
        <div className="mt-2.5 flex justify-between gap-3 text-sm text-panel-foreground">
          <p>
            {formatDate(contractEndDate)}
            <br />
            fin de contrat retenue
          </p>
          <p className="text-right">
            <strong className="font-semibold text-white">
              {remaining === 0
                ? 'Aucun jour restant'
                : `Encore ${plural(remaining, 'jour', 'jours')} à verser`}
            </strong>
            <br />
            fin de droits estimée
          </p>
        </div>
      </div>
      <div className="grid gap-1 text-sm text-panel-foreground">
        {thisMonth && <p className="mb-2">{thisMonth}</p>}
        <p className="text-base font-semibold text-white">{option.title}</p>
        {[...option.lines, ...warnings].map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </>
  );
}
