import type { Annexe } from '@smi/schemas';
import { cn } from 'cn';
import { Badge } from '@/components/ui/badge';
import { annexeLabels, shortAnnexeLabels, statusLabels } from '@/lib/contracts';
import type { PaymentState } from '@/lib/payments';

export const annexeColors: Record<Annexe, string> = {
  '10': 'bg-annex10-soft text-annex10-soft-foreground',
  '8': 'bg-annex8-soft text-secondary-foreground dark:bg-annex8/60',
  teaching: '',
  general: '',
};

interface AnnexeBadgeProps {
  annexe: Annexe;
  /** Leaves out who the annexe is for. */
  isShort?: boolean;
}

export function AnnexeBadge({ annexe, isShort = false }: AnnexeBadgeProps) {
  return (
    <Badge variant="secondary" className={annexeColors[annexe]}>
      {(isShort ? shortAnnexeLabels : annexeLabels)[annexe]}
    </Badge>
  );
}

/** Marks a contract that is not signed yet. */
export function PendingBadge({ className }: { className?: string }) {
  return (
    <Badge className={cn('bg-warning text-warning-foreground', className)}>
      {statusLabels.pending}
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
