import type { Contract } from '@smi/schemas';
import { PaymentBadge } from '@/components/contract-badges';
import { summarizeWork } from '@/lib/contracts';
import { formatShortDay, writeDate } from '@/lib/date';
import { formatCents } from '@/lib/number';
import { isPaymentShown, listEntries } from '@/lib/payments';

/** Dates of a contract, the earliest first, with their work, their gross and their payment. */
export function ContractEntries({ contract, today }: { contract: Contract; today: string }) {
  return (
    <ul
      aria-label="Dates du contrat"
      className="mb-3 divide-y rounded-md bg-muted px-3.5 text-sm xl:mx-2.5"
    >
      {listEntries([contract], today)
        .toReversed()
        .map(({ entry, state }) => (
          <li
            key={entry.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 py-2.5 lg:grid-cols-[9rem_minmax(0,1fr)_7rem_12.625rem]"
          >
            <span className="font-medium">{formatShortDay(entry.date)}</span>{' '}
            <span className="max-lg:row-start-2 max-lg:text-muted-foreground">
              {summarizeWork([entry])}
              {entry.rehearsal && ' · répétition'}
            </span>{' '}
            <span className="text-right tabular-nums">
              {entry.grossCents === null ? 'brut à compléter' : formatCents(entry.grossCents)}
            </span>{' '}
            <span className="text-right empty:hidden lg:pl-3 lg:text-left">
              {state !== 'upcoming' && isPaymentShown(contract, state) && (
                <PaymentBadge
                  state={state}
                  paidLabel={`Payée le ${writeDate(entry.paidOn ?? '')}`}
                />
              )}
            </span>
          </li>
        ))}
    </ul>
  );
}
