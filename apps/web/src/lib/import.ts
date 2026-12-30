import { DAILY_CACHET_HOURS } from '@smi/rules';
import {
  contractDateMax,
  contractDateMin,
  contractLabelMaxLength,
  contractMaxEntries,
  employerNameMaxLength,
  importedContractSchema,
  importMaxContracts,
  importMaxEntries,
  type Annexe,
  type Contract,
  type ContractStatus,
  type Employer,
  type ImportedContract,
} from '@smi/schemas';
import { contractsPath } from '@/lib/contracts';
import { readCsv, writeCsv } from '@/lib/csv';
import { completeTypedDate, readTypedDate, writeDate } from '@/lib/date';
import { tableHeader } from '@/lib/export';
import { parseDecimal } from '@/lib/number';
import { simplify } from '@/lib/text';

export const importPath = `${contractsPath}/import`;

type ImportedEntry = ImportedContract['entries'][number];

/** Names of the columns, once simplified. Those of the export are all there. */
const columnNames = {
  date: ['date'],
  employer: ['employeur'],
  label: ['libelle'],
  basis: ['base'],
  rehearsal: ['repetition'],
  hours: ['heures'],
  annexe: ['annexe'],
  gross: ['brut'],
  paidOn: ['paye le'],
  startDate: ['debut du contrat', 'debut'],
  endDate: ['fin du contrat', 'fin'],
  status: ['statut'],
};
type Column = keyof typeof columnNames;
const columns = Object.keys(columnNames) as Column[];

/** Line of the table that was understood. */
export interface ImportRow {
  /** Number of the line, as a spreadsheet shows it. */
  line: number;
  employerName: string;
  label: string;
  annexe: Annexe;
  status: ContractStatus;
  startDate: string;
  endDate: string;
  paidOn: string | null;
  entry: ImportedEntry;
}

export interface ImportDefaults {
  annexe: Annexe;
  status: ContractStatus;
}

export interface ReadTable {
  rows: ImportRow[];
  problems: string[];
  /** Names of the columns that are not used. */
  ignoredColumns: string[];
}

const compact = (text: string) => simplify(text).replace(/\s+/g, ' ').trim();

/** Two spellings that only differ by the case, the accents or the spaces are the same employer. */
export const employerKey = compact;

const findColumn = (title: string) => {
  // Without the unit, as in "Brut (€)".
  const name = compact(title.replace(/\(.*\)/, ''));
  return columns.find((column) => columnNames[column].includes(name));
};

const readDate = (text: string) => readTypedDate(completeTypedDate(text));

function readAnnexe(text: string): Annexe | undefined {
  const name = compact(text);
  if (/^(annexe )?10\b/.test(name)) return '10';
  if (/^(annexe )?0?8\b/.test(name)) return '8';
  if (name === 'enseignement') return 'teaching';
  if (name === 'regime general') return 'general';
  return undefined;
}

const statuses = new Map<string, ContractStatus>([
  ['signe', 'signed'],
  ['termine', 'signed'],
  ['en attente de signature', 'pending'],
  ['en attente', 'pending'],
]);

const yesOrNo = new Map([
  ['', false],
  ['non', false],
  ['oui', true],
]);

/** Reads one line, and tells everything that is wrong with it. */
function readRow(
  cells: Record<Column, string>,
  line: number,
  defaults: ImportDefaults,
  today: string,
): { row: ImportRow; problems: string[] } {
  const problems: string[] = [];
  const quote = (text: string) => `« ${text} »`;

  const readDay = (column: Column, name: string) => {
    const text = cells[column];
    if (text === '') return '';
    const date = readDate(text);
    if (date === '') {
      problems.push(`${name} ${quote(text)} n’est pas une date. Écrivez par exemple 01/06/2026.`);
    } else if (date < contractDateMin || date > contractDateMax) {
      problems.push(
        `${name} doit être entre le ${writeDate(contractDateMin)} et le ${writeDate(contractDateMax)}.`,
      );
    }
    return date;
  };

  if (cells.date === '') problems.push('la date manque.');
  const date = readDay('date', 'la date');

  if (cells.employer === '') problems.push('l’employeur manque.');
  if (cells.employer.length > employerNameMaxLength) {
    problems.push(`le nom de l’employeur dépasse ${String(employerNameMaxLength)} caractères.`);
  }
  if (cells.label.length > contractLabelMaxLength) {
    problems.push(`le libellé dépasse ${String(contractLabelMaxLength)} caractères.`);
  }

  const annexe = cells.annexe === '' ? defaults.annexe : readAnnexe(cells.annexe);
  if (!annexe) {
    problems.push(
      `l’annexe ${quote(cells.annexe)} est inconnue. Écrivez 10, 8, Enseignement ou Régime général.`,
    );
  }
  const status = cells.status === '' ? defaults.status : statuses.get(compact(cells.status));
  if (!status) {
    problems.push(
      `le statut ${quote(cells.status)} est inconnu. Écrivez Signé ou En attente de signature.`,
    );
  }

  const startDate = readDay('startDate', 'le début du contrat');
  const endDate = readDay('endDate', 'la fin du contrat');
  if ((cells.startDate === '') !== (cells.endDate === '')) {
    problems.push('indiquez à la fois le début et la fin du contrat, ou aucun des deux.');
  }

  const basisName = compact(cells.basis);
  const isDay = basisName === 'cachet' || (basisName === '' && cells.hours === '');
  const hours = cells.hours === '' ? null : parseDecimal(cells.hours);
  if (!['', 'cachet', 'heures'].includes(basisName)) {
    problems.push(`la base ${quote(cells.basis)} est inconnue. Écrivez Cachet ou Heures.`);
  } else if (isDay && annexe && annexe !== '10') {
    problems.push(
      basisName === 'cachet'
        ? 'un cachet n’existe qu’en annexe 10. Indiquez des heures.'
        : 'le nombre d’heures manque : seule l’annexe 10 compte en cachets.',
    );
  } else if (isDay && hours !== null && hours !== DAILY_CACHET_HOURS) {
    problems.push(
      `un cachet compte pour ${String(DAILY_CACHET_HOURS)} h. Laissez les heures vides, ou écrivez Heures comme base.`,
    );
  } else if (!isDay && hours === null) {
    problems.push('le nombre d’heures manque.');
  } else if (!isDay && !(hours !== null && hours > 0)) {
    problems.push(
      `le nombre d’heures ${quote(cells.hours)} n’est pas valable. Écrivez par exemple 7,5.`,
    );
  }

  const rehearsal = yesOrNo.get(compact(cells.rehearsal));
  if (rehearsal === undefined) {
    problems.push(`la répétition ${quote(cells.rehearsal)} est inconnue. Écrivez Oui ou Non.`);
  } else if (rehearsal && annexe && annexe !== '10') {
    problems.push('une répétition ne s’indique qu’en annexe 10.');
  }

  const gross = cells.gross === '' ? null : parseDecimal(cells.gross.replace(/\s*€$/, ''));
  if (gross !== null && !(gross <= 1_000_000)) {
    problems.push(`le brut ${quote(cells.gross)} n’est pas valable. Écrivez par exemple 150,50.`);
  }

  const paidOn = readDay('paidOn', 'le jour du paiement');
  if (paidOn > today) problems.push('le jour du paiement ne peut pas être dans le futur.');

  return {
    problems,
    row: {
      line,
      employerName: cells.employer,
      label: cells.label,
      annexe: annexe ?? defaults.annexe,
      status: status ?? defaults.status,
      startDate: startDate || date,
      endDate: endDate || date,
      paidOn: paidOn || null,
      entry: {
        date,
        basis: isDay ? 'day' : 'hours',
        hours: isDay ? null : hours,
        rehearsal: rehearsal ?? false,
        grossCents: gross === null ? null : Math.round(gross * 100),
      },
    },
  };
}

/** Reads a table, one date by line, whose first line names the columns. */
export function readTable(text: string, defaults: ImportDefaults, today: string): ReadTable {
  const failure = (problem: string): ReadTable => ({
    rows: [],
    problems: [problem],
    ignoredColumns: [],
  });
  const table = readCsv(text);
  if (!table) return failure('Un guillemet ouvert au début d’une case n’est jamais fermé.');
  const lines = table
    .map((cells, index) => ({ cells, line: index + 1 }))
    .filter(({ cells }) => cells.some((cell) => cell !== ''));
  const [header, ...others] = lines;
  if (!header) return failure('Le tableau est vide.');

  const found = header.cells.map(findColumn);
  if (!found.includes('date') || !found.includes('employer')) {
    return failure(
      'La première ligne doit nommer les colonnes, avec au moins « Date » et « Employeur ».',
    );
  }
  const repeated = header.cells.find((_, index) => {
    const column = found[index];
    return column !== undefined && found.indexOf(column) !== index;
  });
  if (repeated !== undefined) return failure(`La colonne « ${repeated} » est en double.`);
  if (others.length === 0) return failure('Le tableau n’a aucune date sous le nom des colonnes.');
  if (others.length > importMaxEntries) {
    return failure(
      `Le tableau a ${String(others.length)} dates. Importez-en ${String(importMaxEntries)} au plus à la fois.`,
    );
  }

  const read = others.map(({ cells, line }) => {
    const cellOf = (column: Column) => cells[found.indexOf(column)] ?? '';
    const values = Object.fromEntries(columns.map((one) => [one, cellOf(one)]));
    const { row, problems } = readRow(values as Record<Column, string>, line, defaults, today);
    // For example an amount with a comma, in a file whose cells are separated by commas.
    if (cells.slice(header.cells.length).some((cell) => cell !== '')) {
      problems.push('il y a plus de cases que de colonnes.');
    }
    return { row, problems };
  });
  return {
    rows: read.map(({ row }) => row),
    problems: read.flatMap(({ row, problems }) =>
      problems.map((problem) => `Ligne ${String(row.line)} : ${problem}`),
    ),
    ignoredColumns: header.cells.filter((cell, index) => cell !== '' && !found[index]),
  };
}

/** Employer named in the table, which the account does not have under a single name. */
export interface UnknownEmployer {
  key: string;
  /** As it is first written. */
  name: string;
}

/** Employers of the account, by name. A name that several of them share is left out. */
function employersByKey(employers: Employer[]): Map<string, Employer> {
  const groups = Map.groupBy(employers, ({ name }) => employerKey(name));
  return new Map(
    [...groups].flatMap(([key, [first, ...others]]) =>
      first && others.length === 0 ? [[key, first]] : [],
    ),
  );
}

export function listUnknownEmployers(rows: ImportRow[], employers: Employer[]): UnknownEmployer[] {
  const known = employersByKey(employers);
  const names = new Map<string, string>();
  for (const { employerName } of rows) {
    const key = employerKey(employerName);
    if (!known.has(key) && !names.has(key)) names.set(key, employerName);
  }
  return [...names].map(([key, name]) => ({ key, name }));
}

/** Contract to import, as it is shown before. */
export interface ContractDraft {
  /** Identifies the contract on the screen. */
  key: string;
  employerName: string;
  /** One of its dates is already entered with the same employer. */
  isLikelyDuplicate: boolean;
  contract: ImportedContract;
}

export interface GroupedContracts {
  drafts: ContractDraft[];
  problems: string[];
}

const contractProblems = new Map<PropertyKey | undefined, string>([
  ['endDate', 'la fin du contrat doit suivre son début.'],
  ['date', 'la date doit être comprise dans le contrat.'],
  [
    'hours',
    'le nombre d’heures dépasse 24 heures par jour jusqu’à la fin du contrat. Si elles couvrent plusieurs jours, indiquez le début et la fin du contrat.',
  ],
]);

/**
 * Gathers the lines of each contract: same employer, label, annexe, start and end.
 *
 * @param choices Employer of the account chosen for an unknown name, by its key. Without one, the
 * employer is created.
 */
export function groupContracts(
  rows: ImportRow[],
  employers: Employer[],
  choices: ReadonlyMap<string, string>,
  existing: Contract[],
): GroupedContracts {
  const known = employersByKey(employers);
  const byId = new Map(employers.map((employer) => [employer.id, employer]));
  const newNames = new Map(
    listUnknownEmployers(rows, employers).map(({ key, name }) => [key, name]),
  );
  const enteredDays = new Set(
    existing.flatMap(({ employerId, entries }) =>
      entries.map(({ date }) => `${employerId} ${date}`),
    ),
  );
  const problems: string[] = [];

  const resolved = rows.map((row) => {
    const key = employerKey(row.employerName);
    const employer = known.get(key) ?? byId.get(choices.get(key) ?? '');
    return { row, employer, employerKey: employer ? `id ${employer.id}` : `name ${key}` };
  });
  const groups = Map.groupBy(resolved, ({ row, employerKey }) =>
    JSON.stringify([employerKey, compact(row.label), row.annexe, row.startDate, row.endDate]),
  );
  const drafts = [...groups].flatMap(([key, group]): ContractDraft[] => {
    const [first] = group;
    if (!first) return [];
    const { row, employer } = first;
    const name = employer?.name ?? newNames.get(employerKey(row.employerName)) ?? row.employerName;
    for (const [field, label] of [
      ['status', 'le statut'],
      ['paidOn', 'le jour du paiement'],
    ] as const) {
      const other = group.find((one) => one.row[field] !== row[field]);
      if (other) {
        problems.push(
          `Ligne ${String(other.row.line)} : ${label} diffère de la ligne ${String(row.line)}, qui fait partie du même contrat.`,
        );
      }
    }
    const contract: ImportedContract = {
      employer: employer ? { id: employer.id } : { name },
      label: row.label,
      annexe: row.annexe,
      status: row.status,
      startDate: row.startDate,
      endDate: row.endDate,
      paidOn: row.paidOn,
      entries: group.map((one) => one.row.entry),
    };
    if (group.length > contractMaxEntries) {
      problems.push(
        `Ligne ${String(row.line)} : le contrat a ${String(group.length)} dates, au lieu de ${String(contractMaxEntries)} au plus.`,
      );
    } else {
      for (const { path } of importedContractSchema.safeParse(contract).error?.issues ?? []) {
        const line = (typeof path[1] === 'number' && group[path[1]]?.row.line) || row.line;
        const problem =
          contractProblems.get(path.at(-1)) ?? 'certaines informations sont incorrectes.';
        problems.push(`Ligne ${String(line)} : ${problem}`);
      }
    }
    const isLikelyDuplicate =
      employer !== undefined &&
      contract.entries.some(({ date }) => enteredDays.has(`${employer.id} ${date}`));
    return [{ key, employerName: name, isLikelyDuplicate, contract }];
  });
  if (drafts.length > importMaxContracts) {
    problems.push(
      `Le tableau a ${String(drafts.length)} contrats. Importez-en ${String(importMaxContracts)} au plus à la fois.`,
    );
  }
  return { drafts, problems };
}

/** Example of a file to import: a contract of two dates, then a contract of one day. */
export function writeTemplate(): string {
  const example = 'Théâtre (exemple à remplacer)';
  const first = [example, 'L’Avare', 'Cachet', 'Non', '', '10', 150.5, ''];
  const bounds = ['01/06/2026', '02/06/2026', 'Signé'];
  return writeCsv([
    tableHeader,
    ['01/06/2026', ...first, ...bounds],
    ['02/06/2026', ...first, ...bounds],
    ['15/06/2026', example, '', 'Heures', 'Non', 7.5, '8', '', '', '', '', ''],
  ]);
}
