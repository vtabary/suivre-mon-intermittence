import type { Contract, WorkEntry } from '@smi/schemas';
import { describe, expect, it } from 'vitest';
import { exportEntries, exportFileName } from '@/lib/export';
import { filterEntries, listEntries, type EntryFilter } from '@/lib/payments';

const entry: WorkEntry = {
  id: 'cachet',
  date: '2026-06-01',
  basis: 'day',
  hours: null,
  rehearsal: false,
  grossCents: 123_450,
  paidOn: '2026-07-05',
};
const contract: Contract = {
  id: 'c1',
  employerId: 'a',
  label: 'L’Avare',
  annexe: '10',
  status: 'signed',
  startDate: '2026-06-01',
  endDate: '2026-06-30',
  createdAt: '2026-06-01T10:00:00.000Z',
  entries: [
    entry,
    {
      ...entry,
      id: 'hours',
      date: '2026-06-30',
      basis: 'hours',
      hours: 7.5,
      rehearsal: true,
      paidOn: null,
    },
  ],
};
const technical: Contract = {
  ...contract,
  id: 'c2',
  employerId: 'b',
  label: '',
  annexe: '8',
  startDate: '2026-06-15',
  endDate: '2026-06-15',
  entries: [
    { ...entry, id: 'unknown', date: '2026-06-15', basis: 'hours', hours: 8, grossCents: null },
  ],
};
const employers = [
  { id: 'a', name: 'Théâtre "Le Rond" ; Paris', siret: null },
  { id: 'b', name: '=1+1', siret: null },
];
const entries = listEntries([contract, technical], '2026-07-01');

describe('exportEntries', () => {
  it('writes a file for a French spreadsheet, by date', () => {
    expect(exportEntries(entries, employers)).toBe(
      '\uFEFF' +
        [
          'Date;Employeur;Libellé;Base;Répétition;Heures;Annexe;Brut (€);Payé le;Début du contrat;Fin du contrat;Statut',
          '01/06/2026;"Théâtre ""Le Rond"" ; Paris";L’Avare;Cachet;Non;12;Annexe 10 (artistes);1234,5;05/07/2026;01/06/2026;30/06/2026;Signé',
          "15/06/2026;'=1+1;;Heures;Non;8;Annexe 8 (techniciens);;05/07/2026;15/06/2026;15/06/2026;Signé",
          '30/06/2026;"Théâtre ""Le Rond"" ; Paris";L’Avare;Heures;Oui;7,5;Annexe 10 (artistes);1234,5;;01/06/2026;30/06/2026;Signé',
          '',
        ].join('\r\n'),
    );
  });
});

describe('filterEntries', () => {
  it.each<[string, EntryFilter, string[]]>([
    ['no criterion', {}, ['hours', 'unknown', 'cachet']],
    ['both bounds, included', { from: '2026-06-01', to: '2026-06-15' }, ['unknown', 'cachet']],
    ['a start just after a date', { from: '2026-06-02' }, ['hours', 'unknown']],
    ['an end just before a date', { to: '2026-06-29' }, ['unknown', 'cachet']],
    ['the annexe', { annexe: '8' }, ['unknown']],
    ['every criterion at once', { employerId: 'a', annexe: '10', state: 'late' }, ['hours']],
  ])('applies %s', (_, filter, ids) => {
    expect(filterEntries(entries, filter).map((one) => one.entry.id)).toEqual(ids);
  });
});

describe('exportFileName', () => {
  it.each<[EntryFilter, string]>([
    [{}, 'cachets.csv'],
    [{ from: '2026-01-01' }, 'cachets-du-2026-01-01.csv'],
    [{ from: '2026-01-01', to: '2026-12-31' }, 'cachets-du-2026-01-01-au-2026-12-31.csv'],
  ])('tells the period of %j', (filter, name) => {
    expect(exportFileName(filter)).toBe(name);
  });
});
