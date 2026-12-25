import type { Contract, Employer, PaymentRequest, WorkEntry } from '@smi/schemas';
import { send } from '@/lib/api';
import { contractsPath, isPast } from '@/lib/contracts';

export const paymentsPath = `${contractsPath}/paiements`;

/** What is not paid is late once the contract is over, and upcoming until then. */
export type PaymentState = 'paid' | 'late' | 'upcoming';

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

export interface PaymentFilter {
  employerId?: string | undefined;
  /** Any state when it is missing. */
  state?: PaymentState | undefined;
}

export const filterEntries = (entries: ContractEntry[], filter: PaymentFilter) =>
  entries.filter(
    ({ contract, state }) =>
      (filter.employerId === undefined || contract.employerId === filter.employerId) &&
      (filter.state === undefined || state === filter.state),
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

/** What each employer still has to pay for past contracts. Those that owe nothing are left out. */
export const listLate = (entries: ContractEntry[], employers: Employer[]) =>
  employers
    .map((employer) => ({
      employer,
      total: sumUp(filterEntries(entries, { employerId: employer.id, state: 'late' })),
    }))
    .filter(({ total }) => total.count > 0);
