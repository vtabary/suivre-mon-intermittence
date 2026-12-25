import type { Annexe } from '@smi/schemas';
import { Badge } from '@/components/ui/badge';
import { annexeLabels } from '@/lib/contracts';
import type { PaymentState } from '@/lib/payments';

export const annexeColors: Record<Annexe, string> = {
  '10': 'bg-violet-100 text-violet-900 dark:bg-violet-900 dark:text-violet-100',
  '8': 'bg-sky-100 text-sky-900 dark:bg-sky-900 dark:text-sky-100',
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
  paid: 'bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100',
  late: 'bg-red-100 text-red-900 dark:bg-red-900 dark:text-red-100',
  upcoming: 'bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-100',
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
