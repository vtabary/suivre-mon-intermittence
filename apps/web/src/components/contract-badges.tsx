import type { Annexe } from '@smi/schemas';
import { Badge } from '@/components/ui/badge';
import { annexeLabels } from '@/lib/contracts';
import type { PaymentState } from '@/lib/payments';

export const annexeColors: Record<Annexe, string> = {
  '10': 'bg-annex10-soft text-annex10-soft-foreground',
  '8': 'bg-annex8-soft text-secondary-foreground dark:bg-annex8/60',
  teaching: '',
  general: '',
};

export function AnnexeBadge({ annexe }: { annexe: Annexe }) {
  return (
    <Badge variant="secondary" className={annexeColors[annexe]}>
      {annexeLabels[annexe]}
    </Badge>
  );
}

const paymentColors: Record<PaymentState, string> = {
  paid: 'bg-secondary text-success',
  late: 'bg-danger-soft text-destructive',
  upcoming: 'bg-secondary text-soft-foreground',
};

interface PaymentBadgeProps {
  state: PaymentState;
  /** Text once paid. */
  paidLabel?: string;
}

/** Red once the contract is over without being paid. */
export function PaymentBadge({ state, paidLabel = 'Payé' }: PaymentBadgeProps) {
  return (
    <Badge variant="secondary" className={paymentColors[state]} data-payment={state}>
      {state === 'paid' ? paidLabel : 'À payer'}
    </Badge>
  );
}
