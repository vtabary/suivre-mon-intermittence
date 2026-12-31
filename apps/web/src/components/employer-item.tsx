import type { Contract, Employer } from '@smi/schemas';
import { cn } from 'cn';
import { PencilIcon } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { hoursOf } from '@/lib/contract-draft';
import { filterParams } from '@/lib/contract-filter';
import { contractsPath } from '@/lib/contracts';
import { employersPath, formatSiret } from '@/lib/employers';
import { formatCents } from '@/lib/number';
import {
  isGrossMissing,
  listLate,
  listPayments,
  paymentParams,
  paymentsPath,
  plural,
  sumUpPayments,
} from '@/lib/payments';
import { formatHours } from '@/lib/progress';

/** Columns of a large screen. A smaller one writes the figures below the name. */
export const employerColumnsClass =
  'xl:grid xl:grid-cols-[minmax(0,1fr)_7rem_6rem_9rem_9rem_2.75rem] xl:items-center xl:gap-x-4';

interface EmployerItemProps {
  employer: Employer;
  /** Contracts with this employer. Missing until they are known. */
  contracts: Contract[] | undefined;
  today: string;
}

export function EmployerItem({ employer, contracts, today }: EmployerItemProps) {
  const { id, name, siret } = employer;
  return (
    <li
      className={cn(
        'flex items-center gap-2 border-b py-3.5 text-[0.9375rem] xl:px-2.5 xl:py-3',
        employerColumnsClass,
      )}
    >
      <div className="min-w-0 flex-1 xl:contents">
        <div className="min-w-0 break-words">
          <p className="text-base font-semibold">{name}</p>
          {siret !== null && (
            <p className="text-sm text-muted-foreground">SIRET {formatSiret(siret)}</p>
          )}
        </div>
        {contracts && <Figures employer={employer} contracts={contracts} today={today} />}
      </div>
      <Link
        to={`${employersPath}/${id}`}
        preventScrollReset
        aria-label={`Modifier ${name}`}
        title="Modifier"
        className="flex size-11 shrink-0 items-center justify-center rounded-md text-soft-foreground outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset xl:col-start-6"
      >
        <PencilIcon aria-hidden="true" className="size-4.5" />
      </Link>
    </li>
  );
}

interface FiguresProps {
  employer: Employer;
  contracts: Contract[];
  today: string;
}

/** What was done with an employer, and what it still owes. */
function Figures({ employer: { id, name }, contracts, today }: FiguresProps) {
  if (contracts.length === 0) {
    return (
      <p className="text-sm text-muted-foreground xl:text-right xl:text-[0.9375rem]">
        Aucun contrat
      </p>
    );
  }
  const count = plural(contracts.length, 'contrat', 'contrats');
  const total = sumUpPayments(listPayments(contracts, today));
  const late = sumUpPayments(listLate(contracts, today));
  const hours = hoursOf(contracts.flatMap(({ entries }) => entries));
  const due = isGrossMissing(late) ? 'À compléter' : formatCents(late.grossCents);
  return (
    <>
      <div className="text-sm text-muted-foreground xl:contents xl:text-[0.9375rem] xl:text-foreground">
        <Link
          to={{
            pathname: contractsPath,
            search: new URLSearchParams({ [filterParams.employerId]: id }).toString(),
          }}
          aria-label={`${count} avec ${name}`}
          className={cn('font-medium text-primary underline xl:justify-self-end', linkClass)}
        >
          {count}
        </Link>
        <Separator />
        <span className="whitespace-nowrap tabular-nums xl:text-right">{formatHours(hours)}</span>
        <Separator />
        <span className="tabular-nums xl:text-right">
          {isGrossMissing(total) ? (
            'brut à compléter'
          ) : (
            <>
              <span className="whitespace-nowrap">
                {formatCents(total.grossCents)}
                <span className="xl:hidden"> brut</span>
              </span>
              {total.unknownCount > 0 && (
                <span className="text-muted-foreground xl:block xl:text-sm">
                  <span className="xl:hidden">, </span>
                  {total.unknownCount} sans brut
                </span>
              )}
            </>
          )}
        </span>
      </div>
      {late.count === 0 ? (
        <span className="text-right text-muted-foreground max-xl:hidden">Rien</span>
      ) : (
        <Link
          to={{
            pathname: paymentsPath,
            search: new URLSearchParams({ [paymentParams.employerId]: id }).toString(),
          }}
          aria-label={`Reste à payer : ${due}, par ${name}`}
          className={cn(
            'mt-1.5 inline-flex rounded-full hover:underline xl:mt-0 xl:justify-self-end',
            linkClass,
          )}
        >
          <Badge className="bg-danger-soft text-[0.8125rem] text-destructive tabular-nums">
            <span className="xl:hidden">Reste </span>
            {isGrossMissing(late) ? due.toLowerCase() : due}
          </Badge>
        </Link>
      )}
    </>
  );
}

const Separator = () => <span className="xl:hidden"> · </span>;

// The area to touch is higher than the text.
const linkClass =
  'relative rounded-sm underline-offset-4 outline-none after:absolute after:-inset-x-1 after:-inset-y-1.5 focus-visible:ring-[3px] focus-visible:ring-ring';
