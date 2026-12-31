import type { Contract, Employer, Entitlement } from '@smi/schemas';
import { cn } from 'cn';
import { Link } from 'react-router';
import {
  linkFocusClass,
  nameOf,
  titleClass,
  type ContractsProps,
} from '@/components/home-sections';
import { filterParams } from '@/lib/contract-filter';
import { contractsPath } from '@/lib/contracts';
import { formatLongDate, formatPeriod } from '@/lib/date';
import { currentEntitlement, entitlementsPath, isOutdated } from '@/lib/entitlements';
import { describeLate } from '@/lib/home';
import { paymentsPath, plural } from '@/lib/payments';

/** What waits for the person: rights to enter, payments to claim, contracts to sign. */
export function TodoSection({ data: { contracts, latest, today }, employers }: ContractsProps) {
  const late = describeLate(contracts, today);
  const pending = contracts.filter(({ status }) => status === 'pending');
  const hasRights = latest !== undefined && currentEntitlement([latest], today) !== undefined;
  const outdated = latest && isOutdated(latest, today) ? latest : undefined;
  const isEmpty = hasRights && !outdated && !late && pending.length === 0;
  return (
    <section aria-labelledby="todo">
      <h2 id="todo" className={cn('mb-3', titleClass)}>
        À faire
      </h2>
      {isEmpty ? (
        <p className="text-sm text-muted-foreground">Rien à faire pour le moment.</p>
      ) : (
        <ul className="grid gap-2.5">
          {!hasRights && (
            <TodoItem
              to={entitlementsPath}
              title={latest ? 'Saisir votre nouveau droit' : 'Saisir votre droit'}
              detail="Il fixe votre date anniversaire. Rien à saisir pour une première demande."
              action="Ouvrir"
              className="bg-secondary text-secondary-foreground"
            />
          )}
          {outdated && (
            <TodoItem
              to={`${entitlementsPath}/${outdated.id}`}
              title="Mettre à jour vos jours restants"
              detail={describeOutdated(outdated, today)}
              action="Ouvrir"
              className="bg-secondary text-secondary-foreground"
            />
          )}
          {late && (
            <TodoItem
              to={paymentsPath}
              title={late.title}
              detail={late.detail}
              action="Voir"
              className="bg-danger-soft"
              actionClassName="text-destructive"
            />
          )}
          {pending.length > 0 && (
            <TodoItem
              to={`${contractsPath}?${filterParams.status}=pending`}
              title={plural(pending.length, 'contrat à signer', 'contrats à signer')}
              detail={describePending(pending, employers)}
              action="Ouvrir"
              className="bg-warning text-warning-foreground"
            />
          )}
        </ul>
      )}
    </section>
  );
}

/** Tells why the days left of rights of the general scheme must be typed again. */
function describeOutdated({ anniversaryDate, remainingOn }: Entitlement, today: string): string {
  if (anniversaryDate < today) return 'La fin de votre droit au chômage est peut-être passée.';
  return `Ils datent du ${formatLongDate(remainingOn ?? '')}, il y a plus d’un mois. Le nombre à jour est sur votre espace France Travail.`;
}

/** Names the employers, with the dates when there is a single contract. */
function describePending(pending: Contract[], employers: Employer[]): string {
  const names = new Set(pending.map(({ employerId }) => nameOf(employers, employerId)));
  const [only, ...others] = pending;
  const dates = only && others.length === 0 ? [formatPeriod(only.startDate, only.endDate)] : [];
  return [...names, ...dates].join(', ');
}

interface TodoItemProps {
  to: string;
  title: string;
  detail: string;
  action: string;
  className: string;
  actionClassName?: string;
}

function TodoItem({ to, title, detail, action, className, actionClassName }: TodoItemProps) {
  return (
    <li>
      <Link
        to={to}
        className={cn(
          'group flex items-center gap-4 rounded-[0.875rem] px-4.5 py-4 text-[0.9375rem]',
          linkFocusClass,
          className,
        )}
      >
        <span className="min-w-0 flex-1 break-words">
          <strong className="block font-semibold">{title}</strong>{' '}
          <span className="block text-sm">{detail}</span>
        </span>
        <span
          className={cn('font-semibold underline-offset-4 group-hover:underline', actionClassName)}
        >
          {action}
        </span>
      </Link>
    </li>
  );
}
