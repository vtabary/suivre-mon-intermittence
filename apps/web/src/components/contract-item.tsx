import type { Contract } from '@smi/schemas';
import { cn } from 'cn';
import { ChevronDownIcon, PencilIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { AnnexeBadge, PaymentBadge, PendingBadge } from '@/components/contract-badges';
import { ContractEntries } from '@/components/contract-entries';
import { contractsPath, isPast, statusLabels, summarizeWork } from '@/lib/contracts';
import { formatPeriod } from '@/lib/date';
import { formatCents } from '@/lib/number';
import { isPaymentShown, listEntries, paymentOfContract, sumUp } from '@/lib/payments';
import type { ScrollState } from '@/lib/scroll';

export interface ListProps {
  /** Names of the employers. */
  names: Map<string, string>;
  /** Filter of the list, to find it again after a change. */
  search: string;
  /** Place of the list in the history, to scroll back to the contract. */
  scrollKey: string;
  today: string;
}

/** Columns of a large screen. A smaller one stacks them on two sides. */
export const columnsClass =
  'xl:grid-cols-[9.75rem_minmax(0,1fr)_7rem_5.5rem_6rem_10rem_2.5rem] xl:items-center xl:gap-x-4';

/** Row of the list, which leads to the form and unfolds the dates. */
export function ContractItem({
  contract,
  names,
  search,
  scrollKey,
  today,
}: ListProps & { contract: Contract }) {
  const { id, employerId, label, annexe, status, startDate, endDate, entries } = contract;
  const employerName = names.get(employerId) ?? 'Employeur inconnu';
  const period = formatPeriod(startDate, endDate);
  const payment = paymentOfContract(contract, today);
  const total = sumUp(listEntries([contract], today));
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <li className="border-b">
      <div
        className={cn(
          'relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 py-3 text-[0.9375rem] hover:bg-muted has-[a:focus-visible]:rounded-md has-[a:focus-visible]:ring-[3px] has-[a:focus-visible]:ring-ring xl:min-h-16 xl:px-2.5 xl:py-2',
          columnsClass,
        )}
      >
        {/* Above the link that covers the contract. */}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`Dates du contrat : ${employerName}, ${period}`}
          title={open ? 'Masquer les dates' : 'Voir les dates'}
          className="relative z-1 -ml-1.5 flex items-center gap-1 justify-self-start rounded-sm px-1.5 py-1 text-left text-sm text-soft-foreground outline-none after:absolute after:-inset-y-2 after:inset-x-0 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring xl:text-[0.9375rem] xl:font-medium xl:text-foreground"
          onClick={() => {
            setOpen(!open);
          }}
        >
          <ChevronDownIcon
            aria-hidden="true"
            className={cn('size-4 shrink-0 transition-transform', open && 'rotate-180')}
          />
          {period}
        </button>
        <div className="min-w-0 break-words max-xl:col-start-1">
          <p className="font-semibold">{employerName}</p>
          {label !== '' && <p className="text-sm text-muted-foreground">{label}</p>}
        </div>
        <p className="max-xl:col-start-1 max-xl:mt-1">
          <AnnexeBadge annexe={annexe} isShort />
        </p>
        <p className="text-right max-xl:col-start-2 max-xl:row-start-1 max-xl:font-semibold">
          {summarizeWork(entries)}
        </p>
        <p className="text-right tabular-nums max-xl:col-start-2 max-xl:row-start-2 max-xl:self-start max-xl:text-sm max-xl:text-muted-foreground">
          {total.unknownCount > 0 ? (
            'brut à compléter'
          ) : (
            <>
              {formatCents(total.grossCents)}
              <span className="xl:hidden"> brut</span>
            </>
          )}
        </p>
        <p className="flex flex-wrap gap-1 max-xl:col-start-2 max-xl:row-start-3 max-xl:mt-1 max-xl:justify-end xl:pl-3">
          {status === 'pending' && <PendingBadge />}
          {status === 'signed' && !isPast(contract, today) && (
            <span className="text-sm">{statusLabels.signed}</span>
          )}
          {payment !== 'upcoming' && isPaymentShown(contract, payment) && (
            <PaymentBadge state={payment} />
          )}
        </p>
        {/* Covers the whole contract, to be easy to reach. */}
        <Link
          to={{ pathname: `${contractsPath}/${id}`, search }}
          state={{ openerKey: scrollKey } satisfies ScrollState}
          aria-label={`Modifier ${employerName}, ${period}`}
          className="outline-none after:absolute after:inset-0 max-xl:absolute max-xl:inset-0 xl:justify-self-center xl:text-soft-foreground"
        >
          <PencilIcon aria-hidden="true" className="size-4.5 max-xl:hidden" />
        </Link>
      </div>
      <div id={panelId} hidden={!open}>
        {open && <ContractEntries contract={contract} today={today} />}
      </div>
    </li>
  );
}
