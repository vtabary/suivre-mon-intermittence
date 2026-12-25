import {
  contractSchema,
  contractsSchema,
  type Annexe,
  type Contract,
  type ContractRequest,
  type ContractStatus,
  type WorkEntry,
} from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { send, sendAndRead } from '@/lib/api';
import { formatCents, formatDecimal } from '@/lib/number';

export const contractsPath = '/contrats';
export const newContractPath = `${contractsPath}/nouveau`;

export const annexeLabels: Record<Annexe, string> = {
  '10': 'Annexe 10 (artistes)',
  '8': 'Annexe 8 (techniciens)',
  teaching: 'Enseignement',
  general: 'Régime général',
};

/** Status that is shown. Nobody chooses "finished": a signed contract becomes so after its end. */
export type ShownStatus = ContractStatus | 'finished';

export const statusLabels: Record<ShownStatus, string> = {
  pending: 'En attente de signature',
  signed: 'Signé',
  finished: 'Terminé',
};

/** Tells whether the last day of a contract is over. */
export const isPast = ({ endDate }: Pick<Contract, 'endDate'>, today: string) => endDate < today;

export const shownStatus = (contract: Contract, today: string): ShownStatus =>
  contract.status === 'signed' && isPast(contract, today) ? 'finished' : contract.status;

export const contractsQuery = queryOptions({
  queryKey: ['contracts'],
  queryFn: ({ signal }) => sendAndRead(contractsSchema, '/api/contracts', { signal }),
});

const pathOf = (id: string) => `/api/contracts/${encodeURIComponent(id)}`;

export const createContract = (body: ContractRequest) =>
  sendAndRead(contractSchema, '/api/contracts', { method: 'POST', body });

export const updateContract = (id: string, body: ContractRequest) =>
  sendAndRead(contractSchema, pathOf(id), { method: 'PUT', body });

export const deleteContract = (id: string) => send(pathOf(id), { method: 'DELETE' });

/** Annexe of the contract that was entered last, whatever its dates. */
export function lastAnnexe(contracts: Contract[]): Annexe | undefined {
  const [first, ...others] = contracts;
  if (!first) return undefined;
  return others.reduce((last, one) => (one.createdAt > last.createdAt ? one : last), first).annexe;
}

/** Sums up the work, for example "2 cachets · 7,5 h". */
export function summarizeWork(entries: WorkEntry[]): string {
  const cachets = entries.filter(({ basis }) => basis === 'day').length;
  const hours = entries.reduce((total, entry) => total + (entry.hours ?? 0), 0);
  return [
    cachets > 0 && `${String(cachets)} ${cachets > 1 ? 'cachets' : 'cachet'}`,
    hours > 0 && `${formatDecimal(hours)} h`,
  ]
    .filter((part) => part !== false)
    .join(' · ');
}

/** Sums up what was entered, for example "2 cachets · 7,5 h · 450,00 € brut". */
export function summarize(entries: WorkEntry[]): string {
  const gross = entries.reduce((total, entry) => total + (entry.grossCents ?? 0), 0);
  const isGrossKnown = entries.every(({ grossCents }) => grossCents !== null);
  return [
    summarizeWork(entries),
    isGrossKnown ? `${formatCents(gross)} brut` : 'brut à compléter',
  ].join(' · ');
}
