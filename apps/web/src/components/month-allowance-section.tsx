import { ButtonLink } from '@/components/button-link';
import { Hint } from '@/components/hint';
import { titleClass } from '@/components/home-sections';
import { nameMonth } from '@/lib/date';
import { currentEntitlement, entitlementsPath, isGeneral } from '@/lib/entitlements';
import { formatCents } from '@/lib/number';
import { plural } from '@/lib/payments';
import { findThisMonth, homeProjectionPath, projectCurrent } from '@/lib/projection';
import type { ProgressData } from '@/lib/use-progress';

/** What the current rights should pay for the current month, or why nothing can be told. */
export function MonthAllowanceSection({ data }: { data: ProgressData }) {
  const { latest, today } = data;
  const current = latest && currentEntitlement([latest], today);
  const projection = projectCurrent(data);
  const month = projection && findThisMonth(projection, today);
  return (
    <section
      aria-labelledby="month-allowance"
      className="grid gap-3.5 rounded-xl border bg-card p-4.5 md:px-6 md:py-5.5"
    >
      <h2 id="month-allowance" className={titleClass}>
        Allocation estimée pour {nameMonth(today.slice(0, 7))}
      </h2>
      {month ? (
        <>
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <p className="font-heading text-[1.75rem] leading-tight font-bold tracking-tight">
              {formatCents(month.netCents)}{' '}
              <span className="font-sans text-[0.9375rem] font-normal tracking-normal">net</span>
            </p>
            <p className="text-[0.9375rem] text-muted-foreground">
              {formatCents(month.grossCents)} brut,{' '}
              {month.paidDays === 0
                ? 'aucun jour indemnisé'
                : plural(month.paidDays, 'jour indemnisé', 'jours indemnisés')}
            </p>
          </div>
          {month.missingCount > 0 && (
            <p className="text-sm">
              {plural(month.missingCount, 'date n’a', 'dates n’ont')} pas de brut ce mois-ci :
              l’allocation est peut-être surestimée.
            </p>
          )}
          <div className="grid gap-1">
            <Hint>
              Selon votre droit en cours et toutes vos dates du mois, faites et prévues, signées ou
              non. Le travail, les absences et les salaires réduisent les jours indemnisés.
            </Hint>
            <Hint>Net avant impôt sur le revenu.</Hint>
          </div>
          <ButtonLink
            variant="outline"
            className="h-11 justify-self-start"
            to={homeProjectionPath}
            preventScrollReset
          >
            Voir l’allocation mois par mois
          </ButtonLink>
        </>
      ) : !current ? (
        // What there is to do already offers to enter them.
        <p className="text-sm text-muted-foreground">
          Aucun droit en cours : il n’y a pas d’allocation à estimer.
        </p>
      ) : isGeneral(current) ? (
        <p className="text-sm text-muted-foreground">
          Votre droit en cours relève du régime général : l’application n’estime que l’allocation
          des annexes 8 et 10.
        </p>
      ) : projection ? (
        // The contract that opened them ends on the last day of the month.
        <p className="text-sm text-muted-foreground">
          Aucune allocation ce mois-ci : votre droit commence le mois prochain.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Indiquez l’allocation journalière de votre notification pour estimer ce que chaque mois
            vous rapporte.
          </p>
          <ButtonLink
            variant="outline"
            className="h-11 justify-self-start"
            to={`${entitlementsPath}/${current.id}`}
          >
            Compléter votre droit
          </ButtonLink>
        </>
      )}
    </section>
  );
}
