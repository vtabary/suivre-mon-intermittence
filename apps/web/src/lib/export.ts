import { DAILY_CACHET_HOURS } from '@smi/rules';
import type { Employer } from '@smi/schemas';
import { annexeLabels, contractsPath, statusLabels } from '@/lib/contracts';
import { writeCsv } from '@/lib/csv';
import { writeDate } from '@/lib/date';
import type { ContractEntry, EntryFilter } from '@/lib/payments';

export const exportPath = `${contractsPath}/export`;

/** Columns of the file, which the import also reads. */
export const tableHeader = [
  'Date',
  'Employeur',
  'Libellé',
  'Base',
  'Répétition',
  'Heures',
  'Annexe',
  'Brut (€)',
  'Payé le',
  'Début du contrat',
  'Fin du contrat',
  'Statut',
];

/** Writes the entries as a CSV file, the earliest first. What is unknown is left empty. */
export function exportEntries(entries: ContractEntry[], employers: Employer[]): string {
  const names = new Map(employers.map(({ id, name }) => [id, name]));
  const rows = entries
    .toSorted((a, b) => a.entry.date.localeCompare(b.entry.date))
    .map(({ entry, contract }) => [
      writeDate(entry.date),
      names.get(contract.employerId) ?? 'Employeur inconnu',
      contract.label,
      entry.basis === 'day' ? 'Cachet' : 'Heures',
      entry.rehearsal ? 'Oui' : 'Non',
      entry.hours ?? DAILY_CACHET_HOURS,
      annexeLabels[contract.annexe],
      entry.grossCents === null ? '' : entry.grossCents / 100,
      writeDate(entry.paidOn ?? ''),
      writeDate(contract.startDate),
      writeDate(contract.endDate),
      statusLabels[contract.status],
    ]);
  return writeCsv([tableHeader, ...rows]);
}

/** Name of the file, for example "cachets-du-2026-01-01-au-2026-12-31.csv". */
export const exportFileName = ({ from, to }: EntryFilter) =>
  `${['cachets', from && `du-${from}`, to && `au-${to}`].filter(Boolean).join('-')}.csv`;
