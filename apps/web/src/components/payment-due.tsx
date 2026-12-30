import { cn } from 'cn';
import { formatCents } from '@/lib/number';
import {
  isGrossMissing,
  plural,
  sumUpPayments,
  type ContractPayment,
  type PaymentTotal,
} from '@/lib/payments';

/** Total of what is late, whatever the filter of the list. */
export function PaymentDue({ late }: { late: ContractPayment[] }) {
  const total = sumUpPayments(late);
  const { count, grossCents } = total;
  return (
    <section aria-label="Reste à payer" className="grid gap-1">
      <h2 className="font-sans tracking-normal text-muted-foreground">Reste à payer</h2>
      <p
        className={cn(
          'font-heading text-[2.375rem] leading-[1.1] font-bold tracking-[-0.03em] xl:text-[2.625rem]',
          count > 0 && 'text-destructive',
        )}
      >
        {isGrossMissing(total) ? 'À compléter' : formatCents(grossCents)}
      </p>
      <p className="text-sm text-muted-foreground">{describeDue(total)}</p>
      {count > 0 && (
        <p className="mt-2 text-sm text-muted-foreground">
          Seuls les contrats passés sont comptés. Ces montants sont bruts : la somme versée, nette
          après impôts, est plus faible.
        </p>
      )}
    </section>
  );
}

function describeDue(total: PaymentTotal): string {
  const { count, unknownCount } = total;
  if (count === 0) return 'Aucun contrat passé ne reste à payer.';
  const contracts = plural(count, 'contrat passé', 'contrats passés');
  if (isGrossMissing(total)) return `Le brut manque pour ${contracts}.`;
  return unknownCount === 0
    ? `brut, pour ${contracts}`
    : `brut, pour ${contracts}, dont ${String(unknownCount)} au brut à compléter`;
}
