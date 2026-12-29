import type { Annexe, Contract, Employer, PaymentRequest, WorkEntry } from '@smi/schemas';
import { send } from '@/lib/api';
import { contractsPath, isPast } from '@/lib/contracts';
import { formatCents } from '@/lib/number';

export const paymentsPath = `${contractsPath}/paiements`;

/** What is not paid is late once the contract is over, and upcoming until then. */
export type PaymentState = 'paid' | 'late' | 'upcoming';

export const paymentStateLabels: Record<PaymentState, string> = {
  late: 'À payer, contrat passé',
  upcoming: 'À payer, contrat en cours ou à venir',
  paid: 'Payées',
};

export const savePayment = (body: PaymentRequest) => send('/api/payments', { method: 'PUT', body });

/** Entry with the contract that it belongs to. */
export interface ContractEntry {
  entry: WorkEntry;
  contract: Contract;
  state: PaymentState;
}

const unpaidState = (contract: Contract, today: string): PaymentState =>
  isPast(contract, today) ? 'late' : 'upcoming';

/** Entries of all the contracts, the latest first. */
export const listEntries = (contracts: Contract[], today: string): ContractEntry[] =>
  contracts
    .flatMap((contract) =>
      contract.entries.map((entry) => ({
        entry,
        contract,
        state: entry.paidOn === null ? unpaidState(contract, today) : ('paid' as const),
      })),
    )
    .sort((a, b) => b.entry.date.localeCompare(a.entry.date));

/** A contract is paid once all its entries are. */
export const paymentOfContract = (contract: Contract, today: string): PaymentState =>
  contract.entries.every(({ paidOn }) => paidOn !== null) ? 'paid' : unpaidState(contract, today);

/** Nothing is asked of an employer before the signature, but what is already paid is still shown. */
export const isPaymentShown = ({ status }: Pick<Contract, 'status'>, state: PaymentState) =>
  status === 'signed' || state === 'paid';

/** What the entries must match. A missing criterion accepts all of them. */
export interface EntryFilter {
  employerId?: string | undefined;
  annexe?: Annexe | undefined;
  state?: PaymentState | undefined;
  /** Bounds of the dates, both included. */
  from?: string | undefined;
  to?: string | undefined;
}

export const filterEntries = (entries: ContractEntry[], filter: EntryFilter) =>
  entries.filter(
    ({ entry, contract, state }) =>
      (filter.employerId === undefined || contract.employerId === filter.employerId) &&
      (filter.annexe === undefined || contract.annexe === filter.annexe) &&
      (filter.state === undefined || state === filter.state) &&
      (filter.from === undefined || entry.date >= filter.from) &&
      (filter.to === undefined || entry.date <= filter.to),
  );

export interface Total {
  count: number;
  grossCents: number;
  /** Number of entries whose gross is unknown, and missing from the total. */
  unknownCount: number;
}

export const sumUp = (entries: ContractEntry[]): Total => ({
  count: entries.length,
  grossCents: entries.reduce((total, { entry }) => total + (entry.grossCents ?? 0), 0),
  unknownCount: entries.filter(({ entry }) => entry.grossCents === null).length,
});

export const plural = (count: number, one: string, many: string) =>
  `${String(count)} ${count > 1 ? many : one}`;

/** For example "300,00 € brut, sans compter 1 date au brut à compléter". */
export function describeGross({ count, grossCents, unknownCount }: Total): string {
  if (unknownCount === count) return 'brut à compléter';
  const known = `${formatCents(grossCents)} brut`;
  return unknownCount === 0
    ? known
    : `${known}, sans compter ${plural(unknownCount, 'date', 'dates')} au brut à compléter`;
}

/** Same with the number of dates, for example "2 dates · 300,00 € brut". */
export const describeTotal = (total: Total) =>
  `${plural(total.count, 'date', 'dates')} · ${describeGross(total)}`;

/** What each employer still has to pay for past contracts. Those that owe nothing are left out. */
export const listLate = (entries: ContractEntry[], employers: Employer[]) =>
  employers
    .map((employer) => ({
      employer,
      total: sumUp(filterEntries(entries, { employerId: employer.id, state: 'late' })),
    }))
    .filter(({ total }) => total.count > 0);
