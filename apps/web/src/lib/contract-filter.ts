import {
  annexeSchema,
  civilDateSchema,
  contractStatusSchema,
  type Annexe,
  type Contract,
  type ContractStatus,
  type Employer,
} from '@smi/schemas';

/** What the contracts of the list must match. A missing criterion accepts all of them. */
export interface ContractFilter {
  employerId?: string | undefined;
  /** Bounds of the period, both included. */
  from?: string | undefined;
  to?: string | undefined;
  annexe?: Annexe | undefined;
  status?: ContractStatus | undefined;
}

/** Names of the criteria in the address of the page, and in the form. */
export const filterParams = {
  employerId: 'employeur',
  from: 'du',
  to: 'au',
  annexe: 'annexe',
  status: 'statut',
} as const satisfies Record<keyof ContractFilter, string>;

/** Reads the criteria of an address. Those that are not valid are ignored. */
export function readFilter(params: URLSearchParams, employers: Employer[]): ContractFilter {
  const read = (name: keyof ContractFilter) => params.get(filterParams[name]);
  return {
    employerId: employers.find(({ id }) => id === read('employerId'))?.id,
    from: civilDateSchema.safeParse(read('from')).data,
    to: civilDateSchema.safeParse(read('to')).data,
    annexe: annexeSchema.safeParse(read('annexe')).data,
    status: contractStatusSchema.safeParse(read('status')).data,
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

export const isFiltering = (filter: ContractFilter) =>
  Object.values(filter).some((criterion) => criterion !== undefined);

/** Keeps the contracts that match every criterion, and have at least one day in the period. */
export const filterContracts = (
  contracts: Contract[],
  { employerId, from, to, annexe, status }: ContractFilter,
) =>
  contracts.filter(
    (contract) =>
      (employerId === undefined || contract.employerId === employerId) &&
      (from === undefined || contract.endDate >= from) &&
      (to === undefined || contract.startDate <= to) &&
      (annexe === undefined || contract.annexe === annexe) &&
      (status === undefined || contract.status === status),
  );
