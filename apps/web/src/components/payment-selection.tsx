import { contractDateMin } from '@smi/schemas';
import { cn } from 'cn';
import { CheckIcon, Undo2Icon } from 'lucide-react';
import { DateField } from '@/components/date-field';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';
import { today } from '@/lib/date';
import { formatCents } from '@/lib/number';
import { isGrossMissing, plural, sumUpPayments, type ContractPayment } from '@/lib/payments';

interface PaymentSelectionProps {
  selected: ContractPayment[];
  /** The contracts are already paid: they can only be put back to pay. */
  isPaid: boolean;
  paidOn: string;
  onPaidOnChange: (date: string) => void;
  isPending: boolean;
  error: Error | null;
  /** What has just been saved. */
  outcome: string | undefined;
}

/** What is selected, and what to do with it. It stays visible beside or below the list. */
export function PaymentSelection({
  selected,
  isPaid,
  paidOn,
  onPaidOnChange,
  isPending,
  error,
  outcome,
}: PaymentSelectionProps) {
  const total = sumUpPayments(selected);
  const { count, grossCents, unknownCount } = total;
  const isEmpty = count === 0;
  // A small screen has no room for what cannot be used yet.
  const foldedClass = isEmpty && 'max-xl:hidden';
  return (
    <section
      aria-label="Sélection"
      data-slot="bottom-summary"
      className="sticky bottom-[calc(4.125rem+1px+max(0.875rem,env(safe-area-inset-bottom)))] z-5 -mx-5 mt-auto -mb-8 grid gap-3 border-t border-border-strong bg-secondary px-5 py-4 md:bottom-0 md:-mx-[clamp(1.25rem,3.5vw,3.5rem)] md:-mb-10 md:px-[clamp(1.25rem,3.5vw,3.5rem)] xl:top-9 xl:bottom-auto xl:col-start-2 xl:m-0 xl:gap-4.5 xl:border-0 xl:rounded-[1rem] xl:p-5.5 [@media(max-height:36rem)]:static"
    >
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <p role="status" className="font-semibold">
            {isEmpty ? (outcome ?? 'Aucun contrat choisi') : plural(count, 'contrat', 'contrats')}
          </p>
          {isEmpty && outcome === undefined && (
            <p className="text-sm text-muted-foreground">
              {isPaid ? 'Cochez les contrats marqués par erreur.' : 'Cochez les contrats payés.'}
            </p>
          )}
          {unknownCount > 0 && (
            <p className="text-sm text-muted-foreground">
              {isGrossMissing(total)
                ? 'brut à compléter'
                : `dont ${String(unknownCount)} au brut à compléter`}
            </p>
          )}
        </div>
        {count > 0 && !isGrossMissing(total) && (
          <p className="text-right font-heading text-[1.375rem] leading-tight font-bold tracking-tight whitespace-nowrap xl:text-2xl">
            {formatCents(grossCents)}
          </p>
        )}
      </div>
      {!isPaid && (
        <div className={cn('[&_input]:bg-card', foldedClass)}>
          <DateField
            label="Payés le"
            isInline
            min={contractDateMin}
            max={today()}
            value={paidOn}
            onChange={onPaidOnChange}
          />
        </div>
      )}
      <Button
        type="submit"
        disabled={isEmpty || isPending}
        className={cn('h-12 text-[0.9375rem] font-semibold', foldedClass)}
      >
        {isPaid ? <Undo2Icon /> : <CheckIcon />}
        {isPaid ? 'Remettre à payer' : 'Marquer comme payés'}
      </Button>
      {error && <FormError>{describeError(error)}</FormError>}
    </section>
  );
}
