import {
  DAILY_CACHET_HOURS,
  MONTHLY_CACHETS,
  MONTHLY_HOURS,
  MONTHLY_HOURS_SEVERAL_EMPLOYERS,
  REQUIRED_HOURS,
  TEACHING_HOURS,
  TEACHING_HOURS_FROM_50,
} from '@smi/rules';
import {
  contractSchema,
  contractsSchema,
  type Annexe,
  type Contract,
  type ContractImport,
  type ContractRequest,
  type ContractStatus,
  type WorkEntry,
} from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { send, sendAndRead } from '@/lib/api';
import { formatCents, formatDecimal } from '@/lib/number';

export const contractsPath = '/contrats';
export const newContractPath = `${contractsPath}/nouveau`;
/** Form of a new employer, over the page of a contract. */
export const contractEmployerPath = 'employeur';

export const annexeLabels: Record<Annexe, string> = {
  '10': 'Annexe 10 (artistes)',
  '8': 'Annexe 8 (techniciens)',
  teaching: 'Enseignement',
  general: 'Régime général',
};

/** Where there is less room. */
export const shortAnnexeLabels: Record<Annexe, string> = {
  ...annexeLabels,
  '10': 'Annexe 10',
  '8': 'Annexe 8',
};

/** Tells how each annexe counts towards the required hours, and up to which limit. */
export const annexeHints: Record<Annexe, string> = {
  '10': `Compte dans les ${String(REQUIRED_HOURS)} h une fois le contrat terminé : 12 h par cachet, ou les heures déclarées, répétitions comprises. Au plus ${String(MONTHLY_CACHETS)} cachets par mois, soit ${String(MONTHLY_CACHETS * DAILY_CACHET_HOURS)} h.`,
  '8': `Compte dans les ${String(REQUIRED_HOURS)} h une fois le contrat terminé, en heures réelles. Au plus ${String(MONTHLY_HOURS)} h par mois, ou ${String(MONTHLY_HOURS_SEVERAL_EMPLOYERS)} h avec plusieurs employeurs dans le mois.`,
  teaching: `Compte dans les ${String(REQUIRED_HOURS)} h seulement si l’établissement est agréé et l’enseignement lié à votre métier : ${String(TEACHING_HOURS)} h au plus, ou ${String(TEACHING_HOURS_FROM_50)} h dès 50 ans.`,
  general: `Ne compte pas dans les ${String(REQUIRED_HOURS)} h des annexes 8 et 10.`,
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

/** A large import takes longer than the other requests. */
export const importContracts = (body: ContractImport) =>
  send('/api/contracts/import', { method: 'POST', body, timeout: 60_000 });

export const updateContract = (id: string, body: ContractRequest) =>
  sendAndRead(contractSchema, pathOf(id), { method: 'PUT', body });

export const deleteContract = (id: string) => send(pathOf(id), { method: 'DELETE' });

/** Annexe of the contract that was entered last, whatever its dates. */
export function lastAnnexe(contracts: Contract[]): Annexe | undefined {
  const [first, ...others] = contracts;
  if (!first) return undefined;
  return others.reduce((last, one) => (one.createdAt > last.createdAt ? one : last), first).annexe;
}

/** What the summaries need to know of an entry, even before it is saved. */
type SummedEntry = Pick<WorkEntry, 'basis' | 'hours' | 'grossCents'>;

/** Sums up the work, for example "2 cachets · 7,5 h". */
export function summarizeWork(entries: SummedEntry[]): string {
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
export function summarize(entries: SummedEntry[]): string {
  const gross = entries.reduce((total, entry) => total + (entry.grossCents ?? 0), 0);
  const isGrossKnown = entries.every(({ grossCents }) => grossCents !== null);
  return [summarizeWork(entries), isGrossKnown ? `${formatCents(gross)} brut` : 'brut à compléter']
    .filter((part) => part !== '')
    .join(' · ');
}
