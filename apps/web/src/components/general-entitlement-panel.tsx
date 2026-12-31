import type { Entitlement } from '@smi/schemas';
import { Panel, PanelLink, titleClass } from '@/components/entitlement-panel';
import { formatLongDate, today } from '@/lib/date';
import { entitlementsPath, isOutdated } from '@/lib/entitlements';
import { generalEndOf, generalEndTitle } from '@/lib/general-end';
import { formatCents } from '@/lib/number';
import { describeOption, optionOf } from '@/lib/option';
import { plural } from '@/lib/payments';
import { progressDisclaimer } from '@/lib/progress';
import type { ProgressData } from '@/lib/use-progress';

interface GeneralEntitlementPanelProps {
  entitlement: Entitlement;
  /** Missing until everything is known. */
  data: ProgressData | undefined;
}

/** Rights that run in the general scheme, with the day on which they can be given up. */
export function GeneralEntitlementPanel({ entitlement, data }: GeneralEntitlementPanelProps) {
  const { id, dailyAllowanceCents, remainingDays, remainingOn } = entitlement;
  const option = data && optionOf(data, entitlement);
  const described = data && option !== undefined ? describeOption(option, data) : undefined;
  const estimate = data && generalEndOf(data, entitlement);
  const facts = [
    dailyAllowanceCents !== null && `${formatCents(dailyAllowanceCents)} brut par jour`,
    remainingDays !== null &&
      remainingOn !== null &&
      `${plural(remainingDays, 'jour restant', 'jours restants')} au ${formatLongDate(remainingOn)}`,
  ].filter((fact) => fact !== false);
  return (
    <Panel label="Droit en cours">
      <div>
        <p className="text-panel-foreground">Droit en cours, chômage (régime général)</p>
        {described && <h2 className={titleClass}>{described.title}</h2>}
        {facts.length > 0 && <p className="mt-2 text-panel-foreground">{facts.join(', ')}.</p>}
      </div>
      {estimate && (
        <div className="grid max-w-prose gap-2 text-sm text-panel-foreground">
          <p className="text-base">
            {generalEndTitle} :{' '}
            <strong className="font-semibold text-white">{formatLongDate(estimate.end)}</strong>
          </p>
          {estimate.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
          {isOutdated(entitlement, today()) && (
            <p className="text-white">
              Vos jours restants ne sont plus à jour : corrigez-les, ou saisissez votre nouveau
              droit s’il est ouvert.
            </p>
          )}
        </div>
      )}
      {described && (
        <div className="grid max-w-prose gap-2 text-sm text-panel-foreground">
          {described.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <p>
            Toutes vos dates faites et prévues comptent, signées ou non. Vos jours restants ne sont
            pas mis à jour par l’application : corrigez-les d’après votre espace France Travail.
            S’ils ont baissé, le droit d’option peut devenir possible plus tôt.
          </p>
          {option && !option.isOver && (
            <p>
              L’indemnisation en annexe 8 ou 10 part au plus tôt du jour de votre demande. Le choix
              est définitif, et ce qu’il vous reste au régime général est perdu.
            </p>
          )}
          <p>{progressDisclaimer}</p>
        </div>
      )}
      <PanelLink to={`${entitlementsPath}/${id}`}>Modifier ce droit</PanelLink>
    </Panel>
  );
}
