import { cn } from 'cn';
import { PencilIcon } from 'lucide-react';
import { useId, useState, type ComponentProps } from 'react';
import { Link, useLocation } from 'react-router';
import { PendingBadge } from '@/components/contract-badges';
import { Button } from '@/components/ui/button';
import { summarizeWork } from '@/lib/contracts';
import { formatPeriod, writeDate } from '@/lib/date';
import { formatCents } from '@/lib/number';
import { scrollKeyOf, type ScrollState } from '@/lib/scroll';
import {
  isGrossMissing,
  paymentsPath,
  plural,
  sumUpPayments,
  type ContractPayment,
} from '@/lib/payments';

/** Number of contracts shown before unfolding the others. */
const firstCount = 10;

interface PaymentGroupProps {
  employerName: string;
  payments: ContractPayment[];
  /** Identifiers of the selected contracts. */
  selectedIds: ReadonlySet<string>;
  disabled: boolean;
  /** Selects contracts, or leaves them out. */
  onSelect: (ids: string[], isSelected: boolean) => void;
}

/** Contracts of an employer, to select one by one or all at once. */
export function PaymentGroup({
  employerName,
  payments,
  selectedIds,
  disabled,
  onSelect,
}: PaymentGroupProps) {
  const id = useId();
  const [isUnfolded, setIsUnfolded] = useState(false);
  const ids = payments.map(({ contract }) => contract.id);
  const selectedCount = ids.filter((one) => selectedIds.has(one)).length;
  const isAllSelected = selectedCount === ids.length;
  const total = sumUpPayments(payments);
  const { count, grossCents, unknownCount } = total;
  const shown = isUnfolded ? payments : payments.slice(0, firstCount);
  const hiddenCount = count - shown.length;
  return (
    <section
      aria-labelledby={`${id}-name`}
      className="overflow-hidden rounded-[1rem] border bg-card text-[0.9375rem]"
    >
      <div className="relative flex min-h-11 items-center gap-3 border-b px-4 py-3.5 sm:gap-3.5 sm:pr-14 sm:pl-4.5">
        <Checkbox
          id={id}
          aria-label={`Tous les contrats : ${employerName}`}
          checked={isAllSelected}
          ref={(box) => {
            if (box) box.indeterminate = selectedCount > 0 && !isAllSelected;
          }}
          disabled={disabled}
          onChange={({ target }) => {
            // What is selected is never hidden.
            if (target.checked) setIsUnfolded(true);
            onSelect(ids, target.checked);
          }}
        />
        <h2
          id={`${id}-name`}
          className="min-w-0 flex-1 text-lg leading-tight font-bold break-words"
        >
          {/* Covers the whole heading, to be easy to reach. */}
          <label htmlFor={id} className="after:absolute after:inset-0">
            {employerName}
          </label>
        </h2>
        <p className="shrink-0 text-right">
          {!isGrossMissing(total) && (
            <span className="block font-semibold whitespace-nowrap tabular-nums">
              {formatCents(grossCents)}
            </span>
          )}{' '}
          <span className="block text-sm text-muted-foreground">
            {plural(count, 'contrat', 'contrats')}
          </span>{' '}
          {unknownCount > 0 && (
            <span className="block text-sm text-muted-foreground">
              {isGrossMissing(total) ? 'brut à compléter' : `${String(unknownCount)} sans brut`}
            </span>
          )}
        </p>
      </div>
      <ul aria-label={`Contrats : ${employerName}`}>
        {shown.map((payment) => (
          <PaymentRow
            key={payment.contract.id}
            payment={payment}
            employerName={employerName}
            isSelected={selectedIds.has(payment.contract.id)}
            disabled={disabled}
            onSelect={onSelect}
          />
        ))}
      </ul>
      {hiddenCount > 0 && (
        <Button
          type="button"
          variant="ghost"
          className="h-11 w-full rounded-none border-t"
          onClick={() => {
            setIsUnfolded(true);
          }}
        >
          {hiddenCount > 1
            ? `Afficher les ${String(hiddenCount)} autres contrats`
            : 'Afficher l’autre contrat'}
        </Button>
      )}
    </section>
  );
}

interface PaymentRowProps extends Pick<
  PaymentGroupProps,
  'employerName' | 'disabled' | 'onSelect'
> {
  payment: ContractPayment;
  isSelected: boolean;
}

function PaymentRow({ payment, employerName, isSelected, disabled, onSelect }: PaymentRowProps) {
  const { contract } = payment;
  const location = useLocation();
  const period = formatPeriod(contract.startDate, contract.endDate);
  const total = sumUpPayments([payment]);
  return (
    <li
      className={cn(
        'flex items-center gap-1 pr-1.5 sm:pr-2',
        isSelected ? 'bg-secondary' : 'hover:bg-muted',
      )}
    >
      <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3 py-2 pl-4 sm:gap-3.5 sm:pl-4.5">
        <Checkbox
          checked={isSelected}
          disabled={disabled}
          onChange={({ target }) => {
            onSelect([contract.id], target.checked);
          }}
        />
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3.5 gap-y-0.5">
          <span className="font-medium sm:min-w-54">{period}</span>{' '}
          <span className="min-w-0 text-sm break-words text-muted-foreground">
            {[contract.label, summarizeWork(contract.entries)]
              .filter((part) => part !== '')
              .join(' · ')}
          </span>{' '}
          {contract.paidOn !== null && (
            <span className="text-sm text-success tabular-nums lg:ml-auto">
              Payé le {writeDate(contract.paidOn)}
            </span>
          )}
          {contract.status === 'pending' && <PendingBadge />}
        </span>{' '}
        <span className="shrink-0 text-right lg:min-w-22">
          {!isGrossMissing(total) && (
            <span className="block whitespace-nowrap tabular-nums">
              {formatCents(total.grossCents)}
            </span>
          )}
          {total.unknownCount > 0 && (
            <span className="block max-w-20 text-sm text-muted-foreground lg:max-w-none">
              brut à compléter
            </span>
          )}
        </span>
      </label>
      <Link
        to={{ pathname: `${paymentsPath}/${contract.id}`, search: location.search }}
        state={{ openerKey: scrollKeyOf(location) } satisfies ScrollState}
        aria-label={`Modifier ${employerName}, ${period}`}
        title="Modifier le contrat"
        className="flex size-11 shrink-0 items-center justify-center rounded-md text-soft-foreground outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset"
      >
        <PencilIcon aria-hidden="true" className="size-4.5" />
      </Link>
    </li>
  );
}

const Checkbox = (props: ComponentProps<'input'>) => (
  // Above the label that covers the heading.
  <input type="checkbox" className="relative z-1 size-5.5 shrink-0 accent-primary" {...props} />
);
