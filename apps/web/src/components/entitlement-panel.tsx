import type { Projection } from '@smi/rules';
import { countDays, type Entitlement } from '@smi/schemas';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/button-link';
import { formatLongDate } from '@/lib/date';
import { entitlementsPath, shortRightsLabels } from '@/lib/entitlements';
import { formatCents } from '@/lib/number';
import { plural } from '@/lib/payments';
import { formatDate } from '@/lib/progress';
import { describeThisMonth, projectionPath } from '@/lib/projection';
import { describeNotified } from '@/lib/waiting';

export const titleClass =
  'mt-1 font-heading text-[1.75rem] leading-[1.1] font-bold tracking-[-0.02em] md:text-4xl';

interface CurrentEntitlementPanelProps {
  entitlement: Entitlement;
  today: string;
  /** Day on which the next rights are examined. Missing until the contracts are known. */
  examination: string | undefined;
  /** Missing until everything is known, or without the daily allowance. */
  projection: Projection | undefined;
}

/** Rights that run in annexe 8 or 10, with the time that they still have. */
export function CurrentEntitlementPanel({
  entitlement,
  today,
  examination,
  projection,
}: CurrentEntitlementPanelProps) {
  const { id, annexe, contractEndDate, anniversaryDate, dailyAllowanceCents } = entitlement;
  const notified = describeNotified(entitlement);
  const thisMonth = projection && describeThisMonth(projection, today);
  const lines = [
    ...notified,
    thisMonth,
    dailyAllowanceCents === null &&
      'Indiquez l’allocation journalière de votre notification pour estimer ce que chaque mois vous rapporte.',
  ].filter((line) => typeof line === 'string');
  // The end of the contract is the day before the first one of the rights.
  const total = countDays(contractEndDate, anniversaryDate) - 1;
  const elapsed = Math.min(Math.max(countDays(contractEndDate, today) - 1, 0), total);
  const left = total - elapsed;
  const isPostponed = examination !== undefined && countDays(anniversaryDate, examination) > 2;
  return (
    <Panel label="Droit en cours">
      <div className="flex flex-col justify-between gap-4 md:flex-row">
        <div>
          <p className="text-panel-foreground">Droit en cours, {annexeName(annexe)}</p>
          <h2 className={titleClass}>Jusqu’au {formatLongDate(anniversaryDate)}</h2>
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
              {left === 0 ? 'Dernier jour' : `Encore ${plural(left, 'jour', 'jours')}`}
            </strong>
            {examination !== undefined && (
              <>
                <br />
                examen le {formatDate(examination)}
              </>
            )}
          </p>
        </div>
        {isPostponed && (
          <p className="mt-2.5 text-sm text-panel-foreground">
            L’examen attend le premier jour sans contrat d’annexe 8 ou 10.
          </p>
        )}
      </div>
      {lines.length > 0 && (
        <div className="grid gap-1 text-sm text-panel-foreground">
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2.5">
        {projection && <PanelLink to={projectionPath}>Voir l’allocation mois par mois</PanelLink>}
        <PanelLink to={`${entitlementsPath}/${id}`}>Modifier ce droit</PanelLink>
      </div>
    </Panel>
  );
}

/** Share of the days of the rights that are over. */
export const ElapsedBar = ({ elapsed, total }: { elapsed: number; total: number }) => (
  <div
    role="img"
    aria-label={`${plural(elapsed, 'jour écoulé', 'jours écoulés')} sur ${String(total)}`}
    className="h-3.5 overflow-hidden rounded-[0.3rem] bg-panel-track"
  >
    <div
      className="h-full bg-panel-accent"
      style={{ width: `${String((elapsed / total) * 100)}%` }}
    />
  </div>
);

/** Daily allowance of the rights, as notified. */
export const DailyAllowance = ({ cents }: { cents: number }) => (
  <div className="shrink-0 md:text-right">
    <p className="text-panel-foreground">Allocation journalière</p>
    <p className={titleClass}>
      {formatCents(cents)}{' '}
      <span className="font-sans text-[0.9375rem] font-normal tracking-normal">brut</span>
    </p>
  </div>
);

/** Asks for the rights that run, when none of those entered do. */
export function MissingEntitlementPanel({ latest }: { latest: Entitlement | undefined }) {
  return (
    <Panel label="Droit en cours">
      <div className="grid gap-2.5">
        <h2 className={titleClass}>Aucun droit en cours</h2>
        <p className="max-w-prose text-panel-foreground">
          {latest && `Votre dernier droit s’est terminé le ${formatDate(latest.anniversaryDate)}. `}
          Saisissez votre droit en cours, tel que France Travail vous l’a notifié : il fixe votre
          date anniversaire, et ses heures ne peuvent pas servir une seconde fois. Si vous touchez
          le chômage du régime général, saisissez-le aussi : l’application cherche quand demander le
          droit d’option.
          {!latest && ' Rien à saisir pour une première demande.'}
        </p>
      </div>
      <PanelLink to={`${entitlementsPath}/nouveau`}>
        {latest ? 'Saisir votre nouveau droit' : 'Saisir votre droit'}
      </PanelLink>
    </Panel>
  );
}

const annexeName = (annexe: Entitlement['annexe']) => shortRightsLabels[annexe].toLowerCase();

export const Panel = ({ label, children }: { label: string; children: ReactNode }) => (
  <section
    aria-label={label}
    className="grid gap-5.5 rounded-[1.25rem] bg-panel px-5 py-6 text-white md:px-9 md:py-7.5"
  >
    {children}
  </section>
);

export const PanelLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <ButtonLink
    className="h-11 justify-self-start border border-panel-border bg-transparent px-4 text-white hover:bg-white/10 focus-visible:ring-white"
    to={to}
    preventScrollReset
  >
    {children}
  </ButtonLink>
);
