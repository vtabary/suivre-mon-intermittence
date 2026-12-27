import type { CreditedPeriod } from '@smi/schemas';
import { useQueryClient } from '@tanstack/react-query';
import { DeletionButton } from '@/components/deletion-button';
import type { Close } from '@/components/form-drawer';
import {
  creditedPeriodsQuery,
  deleteCreditedPeriod,
  periodKindLabels,
} from '@/lib/credited-periods';
import { formatPeriod } from '@/lib/date';

interface PeriodDeletionProps {
  period: CreditedPeriod;
  shortLabel?: string;
  /** Closes the drawer that shows the period, before the period disappears. */
  onClose?: Close;
}

export function PeriodDeletion({ period, onClose, ...props }: PeriodDeletionProps) {
  const client = useQueryClient();
  const dates = formatPeriod(period.startDate, period.endDate);
  return (
    <DeletionButton
      label="Supprimer la période"
      description={`${periodKindLabels[period.kind]}, ${dates} : cette période sera supprimée définitivement.`}
      onDelete={() => deleteCreditedPeriod(period.id)}
      onDeleted={async () => {
        await onClose?.();
        await client.invalidateQueries({ queryKey: creditedPeriodsQuery.queryKey });
      }}
      {...props}
    />
  );
}
