import type { Progress } from '@smi/rules';
import { cn } from 'cn';
import { Link } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { Hint } from '@/components/hint';
import { linkFocusClass, titleClass } from '@/components/home-sections';
import { Badge } from '@/components/ui/badge';
import { allowanceDetailPath, describeMissing, hasSalary } from '@/lib/allowance';
import { contractsPath } from '@/lib/contracts';
import { formatCents } from '@/lib/number';
import { formatDate, formatHours } from '@/lib/progress';
import { describeWaiting } from '@/lib/waiting';
import type { ProgressData } from '@/lib/use-progress';

/** Daily allowance that the dates entered would give at the next examination. */
export function AllowanceSection({ data: { allowance, progress } }: { data: ProgressData }) {
  if (!allowance) return null;
  const { salary, deductions, grossCents } = allowance;
  const missing = describeMissing(salary);
  const isKnown = hasSalary(salary);
  const isProvisional = progress.doneHours < progress.requiredHours;
  return (
    <section
      aria-labelledby="allowance"
      className="grid gap-3.5 rounded-xl border bg-card p-4.5 md:px-6 md:py-5.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="allowance" className={titleClass}>
          Allocation journalière estimée
        </h2>
        {isKnown && isProvisional && <Badge variant="outline">Provisoire</Badge>}
      </div>
      {isKnown ? (
        <>
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <p className="font-heading text-[1.75rem] leading-tight font-bold tracking-tight">
              {formatCents(deductions.netCents)}{' '}
              <span className="font-sans text-[0.9375rem] font-normal tracking-normal">net</span>
            </p>
            <p className="text-[0.9375rem] text-muted-foreground">
              {formatCents(grossCents)} brut, par jour indemnisé
            </p>
          </div>
          <div className="grid gap-1">
            <Hint>{describeBasis(progress)}</Hint>
            <Hint>Net avant impôt sur le revenu.</Hint>
            <Hint>{describeWaiting(allowance)}</Hint>
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Indiquez le brut de vos dates pour estimer l’allocation : il en fait varier le montant.
        </p>
      )}
      {isKnown && missing && <p className="text-sm">{missing}</p>}
      {missing && (
        <Link
          to={contractsPath}
          className={cn(
            'justify-self-start rounded-sm text-sm font-medium text-primary underline underline-offset-4',
            linkFocusClass,
          )}
        >
          Compléter vos contrats
        </Link>
      )}
      {isKnown && (
        <ButtonLink
          variant="outline"
          className="h-11 justify-self-start"
          to={allowanceDetailPath}
          preventScrollReset
        >
          Voir le calcul de l’allocation
        </ButtonLink>
      )}
    </section>
  );
}

/** Tells on which dates the amount is based, and whether they open rights. */
function describeBasis({ examination, search, requiredHours, missingHours }: Progress): string {
  const day = formatDate(examination);
  return search?.isMet
    ? `Pour un droit examiné le ${day}, avec toutes vos dates faites et prévues, signées ou non.`
    : `Vos dates n’ouvrent pas encore de droit au ${day} : il manque ${formatHours(missingHours)} sur ${formatHours(requiredHours)}. C’est le montant que donneraient les heures et les salaires déjà saisis ; ceux que vous ajouterez peuvent l’augmenter.`;
}
