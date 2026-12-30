import type { Contract, Employer } from '@smi/schemas';
import { describe, expect, it } from 'vitest';
import { exportEntries } from '@/lib/export';
import {
  groupContracts,
  listUnknownEmployers,
  readTable,
  writeTemplate,
  type ImportDefaults,
} from '@/lib/import';
import { listEntries } from '@/lib/payments';

const today = '2026-12-01';
const defaults: ImportDefaults = { annexe: '10', status: 'signed' };
const read = (...lines: string[]) => readTable(lines.join('\n'), defaults, today);
const employers: Employer[] = [
  { id: 'a', name: 'Théâtre', siret: null },
  { id: 'b', name: 'Festival', siret: null },
];
const group = (
  lines: string[],
  { choices = new Map<string, string>(), existing = [] as Contract[] } = {},
) => groupContracts(read(...lines).rows, employers, choices, existing);

const entry = {
  id: 'e1',
  date: '2026-06-01',
  basis: 'day' as const,
  hours: null,
  rehearsal: false,
  grossCents: 15_050,
};
const contract: Contract = {
  id: 'c1',
  employerId: 'a',
  label: 'L’Avare',
  annexe: '10',
  status: 'pending',
  startDate: '2026-06-01',
  endDate: '2026-06-03',
  createdAt: '2026-06-01T10:00:00.000Z',
  paidOn: '2026-07-05',
  entries: [
    entry,
    {
      ...entry,
      id: 'e2',
      date: '2026-06-02',
      basis: 'hours',
      hours: 7.5,
      rehearsal: true,
    },
  ],
};

describe('readTable', () => {
  it('only needs a date and an employer', () => {
    const { rows, problems } = read('Employeur;Date', 'Théâtre;1/6/2026');
    expect(problems).toEqual([]);
    expect(rows).toMatchObject([
      {
        line: 2,
        annexe: '10',
        status: 'signed',
        startDate: '2026-06-01',
        endDate: '2026-06-01',
        paidOn: null,
        entry: { date: '2026-06-01', basis: 'day', hours: null, grossCents: null },
      },
    ]);
  });

  it('reads the amounts of a spreadsheet', () => {
    const { rows } = read('Date;Employeur;Brut (€)', '01/06/2026;A;1\u202f234,50 €');
    expect(rows[0]?.entry.grossCents).toBe(123_450);
  });

  it('counts the empty lines, and lists the unknown columns', () => {
    const table = read('Date;Employeur;Couleur', '', ';;', '32/06/2026;A;');
    expect(table.ignoredColumns).toEqual(['Couleur']);
    expect(table.problems).toEqual([expect.stringMatching(/^Ligne 4 : la date « 32/)]);
  });

  it.each([
    ['', /vide/],
    ['01/06/2026;Théâtre', /nommer les colonnes/],
    ['Date;Employeur', /aucune date/],
    ['Date;Employeur;date', /en double/],
    ['Date;Employeur\n"A', /guillemet/],
  ])('refuses %j', (text, problem) => {
    expect(readTable(text, defaults, today).problems).toEqual([expect.stringMatching(problem)]);
  });

  it.each([
    ['Heures', '7h30', /heures « 7h30 »/],
    ['Heures', '0', /heures « 0 »/],
    ['Base;Heures', 'Cachet;8', /compte pour 12 h/],
    ['Base', 'Heures', /heures manque/],
    ['Base', 'Jour', /base « Jour »/],
    ['Annexe', '9', /annexe « 9 »/],
    ['Annexe', '8', /heures manque/],
    ['Annexe;Base', '8;Cachet', /qu’en annexe 10/],
    ['Annexe;Heures;Répétition', '8;8;Oui', /qu’en annexe 10/],
    ['Répétition', 'Peut-être', /répétition/],
    ['Statut', 'Perdu', /statut « Perdu »/],
    ['Brut', '1,234.50', /brut/],
    ['Payé le', '02/12/2026', /futur/],
    ['Début du contrat', '01/06/2026', /à la fois/],
    ['Libellé', 'a'.repeat(101), /libellé/],
    ['Brut', '150;50', /plus de cases/],
  ])('refuses %s = %s', (columns, values, problem) => {
    const { problems } = read(`Date;Employeur;${columns}`, `01/06/2026;A;${values}`);
    expect(problems).toEqual([expect.stringMatching(problem)]);
  });
});

describe('groupContracts', () => {
  it('finds the contracts of an exported file again', () => {
    const file = exportEntries(listEntries([contract], today), employers);
    const { rows, problems } = readTable(file, defaults, today);
    expect(problems).toEqual([]);
    const { drafts } = groupContracts(rows, employers, new Map(), []);
    const { label, annexe, status, startDate, endDate, paidOn } = contract;
    expect(drafts.map((draft) => draft.contract)).toEqual([
      {
        label,
        annexe,
        status,
        startDate,
        endDate,
        paidOn,
        employer: { id: 'a' },
        entries: contract.entries.map(
          (one) =>
            expect.objectContaining({
              date: one.date,
              basis: one.basis,
              hours: one.hours,
              rehearsal: one.rehearsal,
              grossCents: one.grossCents,
            }) as unknown,
        ),
      },
    ]);
  });

  it('makes one contract by day without any bounds', () => {
    const { drafts } = group([
      'Date;Employeur',
      '01/06/2026;Théâtre',
      '01/06/2026;THEATRE',
      '02/06/2026;Théâtre',
    ]);
    expect(drafts.map((draft) => draft.contract.entries.length)).toEqual([2, 1]);
  });

  it('creates an unknown employer once, unless another one is chosen', () => {
    const lines = ['Date;Employeur', '01/06/2026;Cie Éole', '01/06/2026;cie eole'];
    expect(listUnknownEmployers(read(...lines).rows, employers)).toEqual([
      { key: 'cie eole', name: 'Cie Éole' },
    ]);
    expect(group(lines).drafts.map((draft) => draft.contract.employer)).toEqual([
      { name: 'Cie Éole' },
    ]);
    const { drafts } = group(lines, { choices: new Map([['cie eole', 'b']]) });
    expect(drafts.map((draft) => draft.contract.employer)).toEqual([{ id: 'b' }]);
  });

  it('asks which employer to use when several have the same name', () => {
    const twins = [...employers, { id: 'c', name: 'théâtre', siret: null }];
    const { rows } = read('Date;Employeur', '01/06/2026;Théâtre');
    expect(listUnknownEmployers(rows, twins)).toHaveLength(1);
  });

  it('recognizes the dates that are already entered', () => {
    const lines = ['Date;Employeur', '02/06/2026;Théâtre', '02/06/2026;Festival'];
    const { drafts } = group(lines, { existing: [contract] });
    expect(drafts.map((draft) => draft.isLikelyDuplicate)).toEqual([true, false]);
  });

  it.each([
    ['04/06/2026;Théâtre;;01/06/2026;03/06/2026;', /comprise dans le contrat/],
    ['01/06/2026;Théâtre;;03/06/2026;01/06/2026;', /suivre son début/],
    ['01/06/2026;Théâtre;30;;;', /24 heures par jour/],
  ])('refuses %s', (line, problem) => {
    const { problems } = group([
      'Date;Employeur;Heures;Début du contrat;Fin du contrat;Statut',
      line,
    ]);
    expect(problems).toEqual([expect.stringMatching(problem)]);
  });

  it.each([
    ['Statut', 'Signé', 'En attente de signature', /^Ligne 3 : le statut diffère/],
    ['Payé le', '05/07/2026', '', /^Ligne 3 : le jour du paiement diffère/],
  ])('refuses two values of %s in the same contract', (column, one, other, problem) => {
    const { problems } = group([
      `Date;Employeur;${column}`,
      `01/06/2026;Théâtre;${one}`,
      `01/06/2026;Théâtre;${other}`,
    ]);
    expect(problems).toEqual([expect.stringMatching(problem)]);
  });
});

describe('writeTemplate', () => {
  it('can be imported', () => {
    const { rows, problems } = readTable(writeTemplate(), defaults, today);
    expect(problems).toEqual([]);
    const { drafts, problems: others } = groupContracts(rows, [], new Map(), []);
    expect(others).toEqual([]);
    expect(drafts.map((draft) => draft.contract.entries.length)).toEqual([2, 1]);
  });
});
