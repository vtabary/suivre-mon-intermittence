import type { Contract, Employer } from '@smi/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { FormError } from '@/components/form';
import { PaymentDue } from '@/components/payment-due';
import { PaymentFilter } from '@/components/payment-filter';
import { PaymentGroup } from '@/components/payment-group';
import { PaymentSelection } from '@/components/payment-selection';
import { Loading } from '@/layout/loading';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { contractsQuery } from '@/lib/contracts';
import { today, writeDate } from '@/lib/date';
import { employersQuery } from '@/lib/employers';
import {
  groupByEmployer,
  listPayments,
  plural,
  savePayment,
  type ContractPayment,
  type PaymentState,
} from '@/lib/payments';

/** Follows what the employers have paid, and what they still have to pay. */
export function PaymentsPage() {
  const contracts = useQuery(contractsQuery);
  const employers = useQuery(employersQuery);
  const error = contracts.error ?? employers.error;
  return (
    <Page title="Paiements">
      {error && <FormError>{describeError(error)}</FormError>}
      {contracts.data && employers.data ? (
        <Payments contracts={contracts.data} employers={employers.data} />
      ) : (
        !error && <Loading />
      )}
    </Page>
  );
}

function Payments({ contracts, employers }: { contracts: Contract[]; employers: Employer[] }) {
  const payments = listPayments(contracts, today());
  if (payments.length === 0) {
    return <p className="text-sm text-muted-foreground">Aucun contrat pour le moment.</p>;
  }
  return <PaymentForm payments={payments} employers={employers} />;
}

const params = { state: 'paiement', employerId: 'employeur' };

/** Lists of contracts in the address of the page. Without any, what is late is shown. */
const stateParams: Record<PaymentState, string> = {
  late: '',
  upcoming: 'a-venir',
  paid: 'payees',
};

const readState = (search: URLSearchParams): PaymentState => {
  const value = search.get(params.state);
  if (value === stateParams.upcoming) return 'upcoming';
  return value === stateParams.paid ? 'paid' : 'late';
};

interface PaymentFormProps {
  payments: ContractPayment[];
  employers: Employer[];
}

/** Selects contracts, then marks them as paid or puts them back to pay. */
function PaymentForm({ payments, employers }: PaymentFormProps) {
  const client = useQueryClient();
  const [search, setSearch] = useSearchParams();
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  const [paidOn, setPaidOn] = useState(today);

  const state = readState(search);
  const isPaid = state === 'paid';
  const employerId = employers.find(({ id }) => id === search.get(params.employerId))?.id;
  const list = (one: PaymentState) =>
    payments.filter(
      ({ contract, state: own }) =>
        own === one && (employerId === undefined || contract.employerId === employerId),
    );
  // What is not paid is wanted from the oldest, and what is paid from the latest.
  const shown = isPaid ? list(state) : list(state).toReversed();
  // What the filter hides is never changed.
  const selected = shown.filter(({ contract }) => selectedIds.has(contract.id));
  const names = new Map(employers.map(({ id, name }) => [id, name]));

  const { mutate, reset, isPending, error, data } = useMutation({
    mutationFn: async (date: string | null) => {
      await savePayment({
        contractIds: selected.map(({ contract }) => contract.id),
        paidOn: date,
      });
      return describeChange(selected.length, date);
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: contractsQuery.queryKey });
      setSelectedIds(new Set());
    },
  });
  const select = (ids: string[], isSelected: boolean) => {
    reset();
    const kept = selected.map(({ contract }) => contract.id).filter((id) => !ids.includes(id));
    setSelectedIds(new Set(isSelected ? [...kept, ...ids] : kept));
  };
  const filter = (name: string, value: string) => {
    const changed = new URLSearchParams(search);
    if (value === '') changed.delete(name);
    else changed.set(name, value);
    setSearch(changed, { replace: true, preventScrollReset: true });
    reset();
    setSelectedIds(new Set());
  };

  return (
    <form
      aria-label="Enregistrer un paiement"
      // As high as the screen, so that the selection is at its bottom even below a short list.
      className="flex flex-col gap-6.5 max-md:min-h-[calc(100dvh-11.875rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] md:max-xl:min-h-[calc(100dvh-9.25rem)] xl:grid xl:grid-cols-[minmax(0,1fr)_19rem] xl:grid-rows-[auto_1fr] xl:items-start xl:gap-x-10 xl:gap-y-7"
      onSubmit={(event) => {
        event.preventDefault();
        if (selected.length > 0) mutate(isPaid ? null : paidOn);
      }}
    >
      <div className="xl:col-start-2">
        <PaymentDue late={payments.filter((one) => one.state === 'late')} />
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-4.5 xl:col-start-1 xl:row-span-2 xl:row-start-1">
        <PaymentFilter
          state={state}
          counts={{
            late: list('late').length,
            upcoming: list('upcoming').length,
            paid: list('paid').length,
          }}
          onStateChange={(changed) => {
            filter(params.state, stateParams[changed]);
          }}
          employers={employers}
          employerId={employerId ?? ''}
          onEmployerChange={(changed) => {
            filter(params.employerId, changed);
          }}
        />
        {shown.length === 0 && <p>Aucun contrat dans cette liste.</p>}
        {groupByEmployer(shown).map((group) => (
          <PaymentGroup
            key={`${state} ${group.employerId}`}
            employerName={names.get(group.employerId) ?? 'Employeur inconnu'}
            payments={group.payments}
            selectedIds={selectedIds}
            disabled={isPending}
            onSelect={select}
          />
        ))}
      </div>
      {(shown.length > 0 || data !== undefined) && (
        <PaymentSelection
          selected={selected}
          isPaid={isPaid}
          paidOn={paidOn}
          onPaidOnChange={setPaidOn}
          isPending={isPending}
          error={error}
          outcome={data}
        />
      )}
    </form>
  );
}

const describeChange = (count: number, paidOn: string | null) =>
  paidOn === null
    ? `${plural(count, 'contrat remis', 'contrats remis')} à payer.`
    : `${plural(count, 'contrat marqué payé', 'contrats marqués payés')} le ${writeDate(paidOn)}.`;
