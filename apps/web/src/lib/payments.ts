import type { Contract, PaymentRequest, WorkEntry } from '@smi/schemas';
import { send } from '@/lib/api';
import { contractsPath, isPast } from '@/lib/contracts';
import { formatCents } from '@/lib/number';

export const paymentsPath = `${contractsPath}/paiements`;

/** Names of the criteria in the address of the page of the payments. */
export const paymentParams = { state: 'paiement', employerId: 'employeur' };

/** What is not paid is late once the contract is over, and upcoming until then. */
export type PaymentState = 'paid' | 'late' | 'upcoming';

export const savePayment = (body: PaymentRequest) => send('/api/payments', { method: 'PUT', body });

/** Entry with the contract that it belongs to, and the payment of this contract. */
export interface ContractEntry {
  entry: WorkEntry;
  contract: Contract;
  state: PaymentState;
}

/** What is not paid is late once the contract is over. */
export const paymentOfContract = (
  contract: Pick<Contract, 'paidOn' | 'endDate'>,
  today: string,
): PaymentState => {
  if (contract.paidOn !== null) return 'paid';
  return isPast(contract, today) ? 'late' : 'upcoming';
};

/** Entries of all the contracts, the latest first. */
export const listEntries = (contracts: Contract[], today: string): ContractEntry[] =>
  contracts
    .flatMap((contract) => {
      const state = paymentOfContract(contract, today);
      return contract.entries.map((entry) => ({ entry, contract, state }));
    })
    .sort((a, b) => b.entry.date.localeCompare(a.entry.date));

/** Nothing is asked of an employer before the signature, but what is already paid is still shown. */
export const isPaymentShown = ({ status }: Pick<Contract, 'status'>, state: PaymentState) =>
  status === 'signed' || state === 'paid';

/** What the entries must match. A missing criterion accepts all of them. */
export interface EntryFilter {
  employerId?: string | undefined;
  state?: PaymentState | undefined;
  /** Bounds of the dates, both included. */
  from?: string | undefined;
  to?: string | undefined;
}

export const filterEntries = (entries: ContractEntry[], filter: EntryFilter) =>
  entries.filter(
    ({ entry, contract, state }) =>
      (filter.employerId === undefined || contract.employerId === filter.employerId) &&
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

/** Payment of a contract: employers pay it as a whole. */
export interface ContractPayment {
  contract: Contract;
  state: PaymentState;
}

/** Payments of all the contracts, those that end last first. */
export const listPayments = (contracts: Contract[], today: string): ContractPayment[] =>
  contracts
    .map((contract) => ({ contract, state: paymentOfContract(contract, today) }))
    .sort((a, b) => b.contract.endDate.localeCompare(a.contract.endDate));

export const listLate = (contracts: Contract[], today: string) =>
  listPayments(contracts, today).filter(({ state }) => state === 'late');

export interface PaymentTotal {
  /** Number of contracts. */
  count: number;
  /** Total of what is known. */
  grossCents: number;
  /** Number of contracts with a date whose gross is unknown, and missing from the total. */
  unknownCount: number;
}

export const sumUpPayments = (payments: ContractPayment[]): PaymentTotal => ({
  count: payments.length,
  grossCents: payments
    .flatMap(({ contract }) => contract.entries)
    .reduce((total, { grossCents }) => total + (grossCents ?? 0), 0),
  unknownCount: payments.filter(({ contract }) =>
    contract.entries.some(({ grossCents }) => grossCents === null),
  ).length,
});

/** Tells whether there is no amount to show yet. */
export const isGrossMissing = ({ grossCents, unknownCount }: PaymentTotal) =>
  grossCents === 0 && unknownCount > 0;

export interface EmployerPayments {
  employerId: string;
  payments: ContractPayment[];
}

/** Groups payments by employer, in the order in which each employer first appears. */
export const groupByEmployer = (payments: ContractPayment[]): EmployerPayments[] =>
  [...Map.groupBy(payments, ({ contract }) => contract.employerId)].map(([employerId, own]) => ({
    employerId,
    payments: own,
  }));
