import { simplify } from '@/lib/text';
import {
  annexeSchema,
  civilDateSchema,
  type Annexe,
  type Contract,
  type Employer,
} from '@smi/schemas';
import { shownStatus, type ShownStatus } from '@/lib/contracts';
import { isPaymentShown, paymentOfContract } from '@/lib/payments';

export const shownStatuses: ShownStatus[] = ['pending', 'signed', 'finished'];

/** What is due once the contract is over, or already paid. */
export type PaymentFilter = 'late' | 'paid';

export const paymentFilterLabels: Record<PaymentFilter, string> = {
  late: 'À payer',
  paid: 'Payé',
};

/** What the contracts of the list must match. A missing criterion accepts all of them. */
export interface ContractFilter {
  employerId?: string | undefined;
  /** Part of the label, or of the name of the employer. */
  text?: string | undefined;
  /** Bounds of the period, both included. */
  from?: string | undefined;
  to?: string | undefined;
  annexe?: Annexe | undefined;
  status?: ShownStatus | undefined;
  payment?: PaymentFilter | undefined;
}

/** Names of the criteria in the address of the page, and in the form. */
export const filterParams = {
  employerId: 'employeur',
  // Named before it also searched the employers: addresses may have been kept.
  text: 'libelle',
  from: 'du',
  to: 'au',
  annexe: 'annexe',
  status: 'statut',
  payment: 'paiement',
} as const satisfies Record<keyof ContractFilter, string>;

/** Reads the criteria of an address. Those that are not valid are ignored. */
export function readFilter(params: URLSearchParams, employers: Employer[]): ContractFilter {
  const read = (name: keyof ContractFilter) => params.get(filterParams[name]);
  return {
    employerId: employers.find(({ id }) => id === read('employerId'))?.id,
    text: read('text')?.trim() || undefined,
    from: civilDateSchema.safeParse(read('from')).data,
    to: civilDateSchema.safeParse(read('to')).data,
    annexe: annexeSchema.safeParse(read('annexe')).data,
    status: shownStatuses.find((status) => status === read('status')),
    payment: (['late', 'paid'] as const).find((payment) => payment === read('payment')),
  };
}

/** Writes the criteria that are filled in the form, for the address of the page. */
export function readFilterForm(form: HTMLFormElement): URLSearchParams {
  const data = new FormData(form);
  const params = new URLSearchParams();
  for (const name of Object.values(filterParams)) {
    const value = data.get(name);
    if (typeof value === 'string' && value !== '') params.set(name, value);
  }
  return params;
}

/** Bounds of a month given as YYYY-MM. */
export function periodOfMonth(month: string): { from: string; to: string } {
  const [year, number] = month.split('-').map(Number);
  // Day 0 of the next month is the last one of this month.
  const last = new Date(Date.UTC(year ?? 0, number ?? 0, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last)}` };
}

export const isFiltering = (filter: ContractFilter) =>
  Object.values(filter).some((criterion) => criterion !== undefined);

/** Keeps the contracts that match every criterion, and have at least one day in the period. */
export const filterContracts = (
  contracts: Contract[],
  { employerId, text, from, to, annexe, status, payment }: ContractFilter,
  today: string,
  /** Needed to search their names. */
  employers: Employer[] = [],
) =>
  contracts.filter(
    (contract) =>
      (employerId === undefined || contract.employerId === employerId) &&
      (text === undefined ||
        [contract.label, employers.find(({ id }) => id === contract.employerId)?.name ?? ''].some(
          (one) => simplify(one).includes(simplify(text)),
        )) &&
      (from === undefined || contract.endDate >= from) &&
      (to === undefined || contract.startDate <= to) &&
      (annexe === undefined || contract.annexe === annexe) &&
      (status === undefined || shownStatus(contract, today) === status) &&
      (payment === undefined ||
        (paymentOfContract(contract, today) === payment && isPaymentShown(contract, payment))),
  );
